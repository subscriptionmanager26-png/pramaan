import {
  convertToModelMessages,
  createUIMessageStream,
  createUIMessageStreamResponse,
  stepCountIs,
  streamText,
  toUIMessageStream,
  type ModelMessage,
  type UIMessage,
} from "ai";

import { toAiSdkTools } from "@/lib/agent-v2/adapters/ai-sdk";
import { marketClockLine } from "@/lib/agent-v2/clock";
import { describeModel, getModel, type AgentModelRoute } from "@/lib/agent-v2/models";
import { checkNumbers } from "@/lib/agent-v2/number-check";
import { buildSystemPrompt } from "@/lib/agent-v2/prompt";
import { allTools } from "@/lib/agent-v2/registry";
import type { ToolContext, ToolResult } from "@/lib/agent-v2/types";

const DEEP_ROUTE_PATTERN =
  /\b(analy(?:s|z)e|analysis|compare|comparison|backtest|review|deep\s*dive|due\s*diligence)\b/i;

export function textFromUiMessage(message: UIMessage | undefined): string {
  if (!message) return "";
  const parts = message.parts ?? [];
  return parts
    .filter((p): p is { type: "text"; text: string } => p.type === "text" && typeof p.text === "string")
    .map((p) => p.text)
    .join("\n")
    .trim();
}

export function lastUserMessageText(messages: UIMessage[]): string {
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    if (messages[i]?.role === "user") return textFromUiMessage(messages[i]);
  }
  return "";
}

/** Chooses fast vs deep model route from the latest user turn. */
export function chooseAgentRoute(lastUserText: string): AgentModelRoute {
  if (lastUserText.length > 400) return "deep";
  if (DEEP_ROUTE_PATTERN.test(lastUserText)) return "deep";
  return "fast";
}

async function portfolioSnapshotText(ctx: ToolContext): Promise<string> {
  try {
    const mod = await import("@/lib/agent-v2/tools/portfolio");
    const fn = (mod as { portfolioSnapshotText?: (c: ToolContext) => Promise<string> | string })
      .portfolioSnapshotText;
    if (typeof fn === "function") {
      return await fn(ctx);
    }
  } catch {
    // Portfolio helpers may be added on another branch.
  }
  return "";
}

type RunAgentParams = {
  messages: UIMessage[];
  ctx: ToolContext;
  route: AgentModelRoute;
};

export function runAgent({ messages, ctx, route }: RunAgentParams): Response {
  const model = getModel(route);
  const modelLabel = describeModel(route);
  const tools = allTools();
  const toolDataOutputs: unknown[] = [];
  const toolsCalled = new Set<string>();

  const recordResult: (result: ToolResult) => void = (result) => {
    if (result.ok) toolDataOutputs.push(result.data);
  };

  const aiTools = toAiSdkTools(tools, ctx, recordResult);

  return createUIMessageStreamResponse({
    stream: createUIMessageStream({
      originalMessages: messages,
      execute: async ({ writer }) => {
        const clockLine = marketClockLine(ctx.now);
        const portfolioSnapshot = await portfolioSnapshotText(ctx);
        const system = buildSystemPrompt({ clockLine, portfolioSnapshot });
        const modelMessages = await convertToModelMessages(messages, { tools: aiTools });

        const runStream = async (opts: {
          extraSystem?: string;
          priorMessages?: ModelMessage[];
          sendStart: boolean;
          sendFinish: boolean;
        }) => {
          const result = streamText({
            model,
            system: opts.extraSystem ? `${system}\n\n${opts.extraSystem}` : system,
            messages: opts.priorMessages ?? modelMessages,
            tools: aiTools,
            stopWhen: stepCountIs(8),
            onStepEnd: (step) => {
              for (const call of step.toolCalls ?? []) {
                toolsCalled.add(call.toolName);
              }
            },
          });

          writer.merge(
            toUIMessageStream({
              stream: result.stream,
              tools: aiTools,
              originalMessages: opts.sendStart ? messages : undefined,
              sendStart: opts.sendStart,
              sendFinish: opts.sendFinish,
            }),
          );

          const [text, steps, usage] = await Promise.all([result.text, result.steps, result.totalUsage]);
          return { result, text, steps, usage };
        };

        let numberCheck = checkNumbers("", toolDataOutputs);
        let retryDone = false;

        const first = await runStream({ sendStart: true, sendFinish: false });
        numberCheck = checkNumbers(first.text, toolDataOutputs);

        if (!numberCheck.ok && !retryDone) {
          retryDone = true;
          const responseMessages = await first.result.responseMessages;
          const note = [
            "## Number check (required)",
            `Your previous answer included figures not found in tool outputs: ${numberCheck.unsourced.join(", ")}.`,
            "Provide a corrected answer that removes them or replaces them using only tool-sourced figures.",
          ].join("\n");
          const second = await runStream({
            extraSystem: note,
            priorMessages: [...modelMessages, ...responseMessages],
            sendStart: false,
            sendFinish: true,
          });
          numberCheck = checkNumbers(second.text, toolDataOutputs);
          logAgentV2Request({
            route,
            model: modelLabel,
            steps: first.steps.length + second.steps.length,
            tools: [...toolsCalled],
            usage: second.usage,
            numberCheck,
          });
          return;
        }

        writer.write({ type: "finish" });
        logAgentV2Request({
          route,
          model: modelLabel,
          steps: first.steps.length,
          tools: [...toolsCalled],
          usage: first.usage,
          numberCheck,
        });
      },
    }),
  });
}

type AgentV2RequestLog = {
  route: AgentModelRoute;
  model: string;
  steps: number;
  tools: string[];
  usage: { inputTokens?: number; outputTokens?: number; totalTokens?: number };
  numberCheck: { ok: boolean; unsourced: string[]; checked: number };
};

function logAgentV2Request(line: AgentV2RequestLog): void {
  console.info(
    JSON.stringify({
      event: "agent_v2_request",
      route: line.route,
      model: line.model,
      steps: line.steps,
      tools: line.tools,
      tokens: {
        input: line.usage.inputTokens ?? null,
        output: line.usage.outputTokens ?? null,
        total: line.usage.totalTokens ?? null,
      },
      numberCheck: {
        ok: line.numberCheck.ok,
        unsourcedCount: line.numberCheck.unsourced.length,
        checked: line.numberCheck.checked,
      },
    }),
  );
}