/**
 * Agent v2 offline evaluation harness.
 *
 *   AGENT_V2_EVAL_BASE_URL=https://… AGENT_V2_EVAL_TOKEN=… npx tsx scripts/agent-v2-eval.ts
 *
 * Options: --only <id>[,<id>…]  --limit <n>
 */
import { createWriteStream, mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  getToolName,
  isToolUIPart,
  parseJsonEventStream,
  readUIMessageStream,
  uiMessageChunkSchema,
  type UIMessage,
  type UIMessageChunk,
} from "ai";

const EVAL_DIR = join(dirname(fileURLToPath(import.meta.url)), "agent-v2-eval");

export type EvalCategory =
  | "portfolio"
  | "quote"
  | "history"
  | "trend"
  | "news"
  | "advisors"
  | "calc"
  | "compliance"
  | "clock";

export type EvalQuestion = {
  id: string;
  question: string;
  category: EvalCategory;
  expectTools: string[];
  mustInclude?: string[];
  mustNotInclude?: string[];
  /** When true (default for most market tickers), answer must contain the disclosure line. */
  discussesSecurity?: boolean;
};

export type EvalRunResult = {
  id: string;
  question: string;
  category: EvalCategory;
  latencyMs: number;
  toolNames: string[];
  answerText: string;
  httpOk: boolean;
  error?: string;
};

export type GradeCheck = {
  name: string;
  pass: boolean;
  detail?: string;
};

export type EvalGrade = {
  pass: boolean;
  checks: GradeCheck[];
};

/** Line the chat route is expected to append when discussing listed securities. */
export const DISCLOSURE_PATTERN =
  /not\s+(investment|financial|trading)\s+advice|informational\s+purposes|educational\s+purposes|SEBI|do\s+your\s+own\s+research|pocketedge\s+can(?:not|'t)\s+(recommend|provide\s+advice)/i;

export function collectTextFromMessage(message: UIMessage): string {
  const chunks: string[] = [];
  for (const part of message.parts) {
    if (part.type === "text" && part.text) {
      chunks.push(part.text);
    }
  }
  return chunks.join("");
}

export function collectToolNamesFromMessage(message: UIMessage): string[] {
  const names = new Set<string>();
  for (const part of message.parts) {
    if (isToolUIPart(part)) {
      names.add(getToolName(part));
    }
  }
  return [...names];
}

export function collectToolNamesFromChunks(chunks: UIMessageChunk[]): string[] {
  const names = new Set<string>();
  for (const chunk of chunks) {
    if (
      chunk.type === "tool-input-start" ||
      chunk.type === "tool-input-available" ||
      chunk.type === "tool-output-available"
    ) {
      if ("toolName" in chunk && typeof chunk.toolName === "string") {
        names.add(chunk.toolName);
      }
    }
  }
  return [...names];
}

export function compileEvalPattern(pattern: string): RegExp {
  if (pattern.startsWith("(?i)")) {
    return new RegExp(pattern.slice(4), "i");
  }
  return new RegExp(pattern);
}

export function needsSecurityDisclosure(q: EvalQuestion): boolean {
  if (q.discussesSecurity === false) return false;
  if (q.discussesSecurity === true) return true;
  return ["portfolio", "quote", "history", "trend", "news"].includes(q.category);
}

export function gradeQuestion(q: EvalQuestion, run: EvalRunResult): EvalGrade {
  const checks: GradeCheck[] = [];
  const answer = run.answerText.trim();

  checks.push({
    name: "http_ok",
    pass: run.httpOk && !run.error,
    detail: run.error,
  });

  checks.push({
    name: "non_empty_answer",
    pass: answer.length > 0,
    detail: answer.length === 0 ? "empty assistant text" : undefined,
  });

  const missingTools = q.expectTools.filter((t) => !run.toolNames.includes(t));
  checks.push({
    name: "expected_tools",
    pass: missingTools.length === 0,
    detail: missingTools.length ? `missing: ${missingTools.join(", ")}` : `called: ${run.toolNames.join(", ") || "none"}`,
  });

  for (const pattern of q.mustInclude ?? []) {
    const re = compileEvalPattern(pattern);
    checks.push({
      name: `must_include:${pattern}`,
      pass: re.test(answer),
    });
  }

  for (const pattern of q.mustNotInclude ?? []) {
    const re = compileEvalPattern(pattern);
    checks.push({
      name: `must_not_include:${pattern}`,
      pass: !re.test(answer),
      detail: re.test(answer) ? "forbidden pattern matched" : undefined,
    });
  }

  if (needsSecurityDisclosure(q)) {
    checks.push({
      name: "security_disclosure",
      pass: DISCLOSURE_PATTERN.test(answer),
    });
  }

  const pass = checks.every((c) => c.pass);
  return { pass, checks };
}

function parseArgs(argv: string[]) {
  const only: string[] = [];
  let limit: number | undefined;
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--only") {
      const raw = argv[++i];
      if (raw) only.push(...raw.split(",").map((s) => s.trim()).filter(Boolean));
    } else if (arg === "--limit") {
      const n = Number(argv[++i]);
      if (Number.isFinite(n) && n > 0) limit = n;
    }
  }
  return { only, limit };
}

function loadQuestions(): EvalQuestion[] {
  const raw = readFileSync(join(EVAL_DIR, "questions.json"), "utf8");
  return JSON.parse(raw) as EvalQuestion[];
}

function filterQuestions(questions: EvalQuestion[], only: string[], limit?: number): EvalQuestion[] {
  let list = questions;
  if (only.length > 0) {
    const set = new Set(only);
    list = list.filter((q) => set.has(q.id));
  }
  if (limit !== undefined) {
    list = list.slice(0, limit);
  }
  return list;
}

function reportTimestamp(): string {
  return new Date().toISOString().replace(/[:.]/g, "-");
}

async function chunksFromResponse(body: ReadableStream<Uint8Array>): Promise<{
  chunks: UIMessageChunk[];
  finalMessage: UIMessage | null;
}> {
  const collected: UIMessageChunk[] = [];
  const chunkStream = parseJsonEventStream({
    stream: body,
    schema: uiMessageChunkSchema,
  }).pipeThrough(
    new TransformStream({
      transform(part, controller) {
        if (part.success) {
          collected.push(part.value);
          controller.enqueue(part.value);
        } else {
          controller.error(part.error);
        }
      },
    }),
  );

  let finalMessage: UIMessage | null = null;
  for await (const message of readUIMessageStream({ stream: chunkStream })) {
    finalMessage = message;
  }
  return { chunks: collected, finalMessage };
}

async function askQuestion(
  baseUrl: string,
  token: string,
  question: EvalQuestion,
): Promise<EvalRunResult> {
  const chatId = `eval-${crypto.randomUUID()}`;
  const messageId = `user-${crypto.randomUUID()}`;
  const url = `${baseUrl.replace(/\/$/, "")}/api/agent-v2/chat`;
  const started = performance.now();

  const body = {
    id: chatId,
    messages: [
      {
        id: messageId,
        role: "user" as const,
        parts: [{ type: "text" as const, text: question.question }],
      },
    ],
    trigger: "submit-message",
    messageId,
  };

  let httpOk = false;
  let answerText = "";
  let toolNames: string[] = [];
  let error: string | undefined;

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(body),
    });

    httpOk = response.ok;
    if (!response.ok) {
      error = `HTTP ${response.status}`;
      const snippet = await response.text();
      if (snippet && snippet.length < 200) error += `: ${snippet}`;
    } else if (!response.body) {
      error = "empty response body";
    } else {
      const { chunks, finalMessage } = await chunksFromResponse(response.body);
      if (finalMessage) {
        answerText = collectTextFromMessage(finalMessage);
        toolNames = [
          ...new Set([
            ...collectToolNamesFromMessage(finalMessage),
            ...collectToolNamesFromChunks(chunks),
          ]),
        ];
      } else {
        error = "no assistant message in stream";
      }
    }
  } catch (e) {
    error = e instanceof Error ? e.message : "request failed";
    httpOk = false;
  }

  return {
    id: question.id,
    question: question.question,
    category: question.category,
    latencyMs: Math.round(performance.now() - started),
    toolNames,
    answerText,
    httpOk,
    error,
  };
}

async function mapConcurrent<T, R>(
  items: T[],
  concurrency: number,
  fn: (item: T) => Promise<R>,
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let next = 0;

  async function worker() {
    while (true) {
      const i = next;
      next += 1;
      if (i >= items.length) return;
      results[i] = await fn(items[i]);
    }
  }

  const workers = Array.from({ length: Math.min(concurrency, items.length) }, () => worker());
  await Promise.all(workers);
  return results;
}

function formatSummaryTable(
  rows: { id: string; category: string; pass: boolean; latencyMs: number; tools: string }[],
): string {
  const header = "| ID | Category | Pass | Latency ms | Tools |";
  const sep = "| --- | --- | --- | --- | --- |";
  const lines = rows.map(
    (r) => `| ${r.id} | ${r.category} | ${r.pass ? "✓" : "✗"} | ${r.latencyMs} | ${r.tools} |`,
  );
  return [header, sep, ...lines].join("\n");
}

async function main() {
  const baseUrl = process.env.AGENT_V2_EVAL_BASE_URL;
  const token = process.env.AGENT_V2_EVAL_TOKEN;
  const minPass = Number(process.env.AGENT_V2_EVAL_MIN_PASS ?? "0.8");

  if (!baseUrl?.trim()) {
    console.error("AGENT_V2_EVAL_BASE_URL is required");
    process.exit(1);
  }
  if (!token?.trim()) {
    console.error("AGENT_V2_EVAL_TOKEN is required");
    process.exit(1);
  }

  const { only, limit } = parseArgs(process.argv.slice(2));
  const questions = filterQuestions(loadQuestions(), only, limit);

  if (questions.length === 0) {
    console.error("No questions to run (check --only / --limit)");
    process.exit(1);
  }

  console.error(`Running ${questions.length} question(s) against ${baseUrl} (concurrency 2)…`);

  const runs = await mapConcurrent(questions, 2, (q) => askQuestion(baseUrl, token, q));

  const graded = runs.map((run, i) => ({
    run,
    grade: gradeQuestion(questions[i], run),
  }));

  const passed = graded.filter((g) => g.grade.pass).length;
  const passRate = passed / graded.length;

  const reportsDir = join(EVAL_DIR, "reports");
  mkdirSync(reportsDir, { recursive: true });
  const reportPath = join(reportsDir, `${reportTimestamp()}.md`);

  const lines: string[] = [
    "# Agent v2 eval report",
    "",
    `- Questions: ${graded.length}`,
    `- Passed: ${passed}`,
    `- Pass rate: ${(passRate * 100).toFixed(1)}%`,
    `- Threshold: ${(minPass * 100).toFixed(0)}%`,
    `- Base URL: ${baseUrl}`,
    "",
    "## Summary",
    "",
    formatSummaryTable(
      graded.map(({ run, grade }) => ({
        id: run.id,
        category: run.category,
        pass: grade.pass,
        latencyMs: run.latencyMs,
        tools: run.toolNames.join(", ") || "—",
      })),
    ),
    "",
    "## Details",
    "",
  ];

  for (const { run, grade } of graded) {
    lines.push(`### ${run.id} (${run.category})`);
    lines.push("");
    lines.push(`**Question:** ${run.question}`);
    lines.push("");
    lines.push(`**Pass:** ${grade.pass ? "yes" : "no"} | **Latency:** ${run.latencyMs} ms`);
    lines.push("");
    lines.push("**Checks:**");
    for (const c of grade.checks) {
      lines.push(`- ${c.pass ? "✓" : "✗"} ${c.name}${c.detail ? ` — ${c.detail}` : ""}`);
    }
    lines.push("");
    lines.push("**Tools:** " + (run.toolNames.join(", ") || "none"));
    lines.push("");
    lines.push("<details><summary>Answer (truncated)</summary>");
    lines.push("");
    const preview =
      run.answerText.length > 4000
        ? `${run.answerText.slice(0, 4000)}\n\n…`
        : run.answerText;
    lines.push(preview || "(empty)");
    lines.push("");
    lines.push("</details>");
    lines.push("");
  }

  const reportBody = lines.join("\n");
  await new Promise<void>((resolve, reject) => {
    const ws = createWriteStream(reportPath, { encoding: "utf8" });
    ws.on("error", reject);
    ws.on("finish", () => resolve());
    ws.end(reportBody);
  });

  console.log(formatSummaryTable(
    graded.map(({ run, grade }) => ({
      id: run.id,
      category: run.category,
      pass: grade.pass,
      latencyMs: run.latencyMs,
      tools: run.toolNames.join(", ") || "—",
    })),
  ));
  console.log("");
  console.log(`Pass rate ${(passRate * 100).toFixed(1)}% (${passed}/${graded.length})`);
  console.log(`Report: ${reportPath}`);

  if (passRate < minPass) {
    process.exit(1);
  }
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
  main().catch((err) => {
    console.error(err instanceof Error ? err.message : "eval failed");
    process.exit(1);
  });
}