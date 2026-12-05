import {
  convertToModelMessages,
  createUIMessageStream,
  createUIMessageStreamResponse,
  stepCountIs,
  streamText,
  toUIMessageStream,
  type ModelMessage,
  type UIMessage,
  type UIMessageChunk,
} from "ai";

import {
  decideBufferedTextFlush,
  isTextStreamPart,
  verificationWarningTextParts,
} from "@/lib/agent-v2/answer-buffer";
import { toAiSdkTools } from "@/lib/agent-v2/adapters/ai-sdk";
import { marketClockLine } from "@/lib/agent-v2/clock";
import {
  adviceNote,
  buildSecondPassSystemNote,
  checkAnswerCompliance,
  classifyAdviceRequest,
  complianceSafeFallbackText,
  pass1ReadyToEmit,
  shouldUseComplianceFallbackAfterPass2,
} from "@/lib/agent-v2/compliance";
import { describeModel, getModel, resolveAgentV2Provider, type AgentModelRoute } from "@/lib/agent-v2/models";
import { checkNumbers } from "@/lib/agent-v2/number-check";
import { buildSystemPrompt, composeAgentSystem } from "@/lib/agent-v2/prompt";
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

async function consumeBufferedUiStream(
  stream: ReadableStream<UIMessageChunk>,
  writer: { write: (part: UIMessageChunk) => void },
): Promise<UIMessageChunk[]> {
  const buffered: UIMessageChunk[] = [];
  const reader = stream.getReader();
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (isTextStreamPart(value)) {
        buffered.push(value);
      } else {
        writer.write(value);
      }
    }
  } finally {
    reader.releaseLock();
  }
  return buffered;
}

function flushBufferedText(writer: { write: (part: UIMessageChunk) => void }, parts: UIMessageChunk[]): void {
  for (const part of parts) writer.write(part);
}

function complianceFallbackTextParts(id: string): UIMessageChunk[] {
  const text = complianceSafeFallbackText();
  return [
    { type: "text-start", id },
    { type: "text-delta", id, delta: text },
    { type: "text-end", id },
  ];
}

function fallbackTextPartId(bufferedText: UIMessageChunk[]): string {
  for (const part of bufferedText) {
    if (part.type === "text-start" || part.type === "text-delta") {
      return part.id;
    }
  }
  return "compliance-fallback";
}

type RunAgentParams = {
  messages: UIMessage[];
  ctx: ToolContext;
  route: AgentModelRoute;
};

export function runAgent({ messages, ctx, route }: RunAgentParams): Response {
  const model = getModel(route);
  const modelLabel = describeModel(route);
  const provider = resolveAgentV2Provider();
  const tools = allTools();
  const toolDataOutputs: unknown[] = [];
  const toolsCalled = new Set<string>();

  const recordResult: (result: ToolResult) => void = (result) => {
    if (result.ok) toolDataOutputs.push(result.data);
  };

  const aiTools = toAiSdkTools(tools, ctx, recordResult);

  const anthropicProviderOptions =
    provider === "anthropic"
      ? ({ anthropic: { effort: route === "deep" ? ("high" as const) : ("low" as const) } } as const)
      : undefined;

  return createUIMessageStreamResponse({
    stream: createUIMessageStream({
      originalMessages: messages,
      execute: async ({ writer }) => {
        const clockLine = marketClockLine(ctx.now);
        const portfolioSnapshot = await portfolioSnapshotText(ctx);
        const lastUserText = lastUserMessageText(messages);
        const adviceRequest = classifyAdviceRequest(lastUserText);
        let systemParts = buildSystemPrompt({ clockLine, portfolioSnapshot });
        if (adviceRequest.asksForRecommendation && adviceRequest.kind) {
          const adviceBlock = adviceNote(adviceRequest.kind);
          const context = [systemParts.context, adviceBlock].filter((b) => b.trim()).join("\n\n");
          systemParts = { ...systemParts, context };
        }
        // Figures the user typed (e.g. "12-month", "₹1,00,000") are legitimately repeated in answers.
        const userTexts = messages.filter((m) => m.role === "user").map((m) => textFromUiMessage(m));
        const numberContext = [clockLine, portfolioSnapshot, ...userTexts].filter((s) => s.trim());
        const modelMessages = await convertToModelMessages(messages, { tools: aiTools });
        const complianceKind = adviceRequest.asksForRecommendation ? adviceRequest.kind : undefined;

        const runStream = async (opts: {
          extraSystem?: string;
          priorMessages?: ModelMessage[];
          sendStart: boolean;
        }) => {
          const system = composeAgentSystem(systemParts, provider, opts.extraSystem);
          const result = streamText({
            model,
            system,
            messages: opts.priorMessages ?? modelMessages,
            tools: aiTools,
            stopWhen: stepCountIs(8),
            providerOptions: anthropicProviderOptions,
            onStepEnd: (step) => {
              for (const call of step.toolCalls ?? []) {
                toolsCalled.add(call.toolName);
              }
            },
          });

          const uiStream = toUIMessageStream({
            stream: result.stream,
            tools: aiTools,
            originalMessages: opts.sendStart ? messages : undefined,
            sendStart: opts.sendStart,
            sendFinish: false,
          });

          const bufferedText = await consumeBufferedUiStream(uiStream, writer);
          const [text, steps, usage] = await Promise.all([result.text, result.steps, result.totalUsage]);
          return { result, text, steps, usage, bufferedText };
        };

        const first = await runStream({ sendStart: true });
        const firstCheck = checkNumbers(first.text, toolDataOutputs, numberContext);
        const firstCompliance = checkAnswerCompliance(first.text, complianceKind);
        const afterFirst = decideBufferedTextFlush(1, pass1ReadyToEmit(firstCheck.ok, firstCompliance.ok));

        if (afterFirst.emitBufferedText) {
          flushBufferedText(writer, first.bufferedText);
          writer.write({ type: "finish" });
          logAgentV2Request({
            route,
            model: modelLabel,
            steps: first.steps.length,
            tools: [...toolsCalled],
            usage: first.usage,
            numberCheck: firstCheck,
            compliance: firstCompliance,
          });
          return;
        }

        const responseMessages = await first.result.responseMessages;
        const note = buildSecondPassSystemNote({
          numberUnsourced: firstCheck.ok ? undefined : firstCheck.unsourced,
          complianceReasons: firstCompliance.ok ? undefined : firstCompliance.reasons,
        });
        const second = await runStream({
          extraSystem: note,
          priorMessages: [...modelMessages, ...responseMessages],
          sendStart: false,
        });
        const secondCheck = checkNumbers(second.text, toolDataOutputs, numberContext);
        const secondCompliance = checkAnswerCompliance(second.text, complianceKind);
        const useComplianceFallback = shouldUseComplianceFallbackAfterPass2(
          adviceRequest.asksForRecommendation,
          secondCompliance.ok,
        );

        if (useComplianceFallback) {
          flushBufferedText(writer, complianceFallbackTextParts(fallbackTextPartId(second.bufferedText)));
        } else {
          const afterSecond = decideBufferedTextFlush(2, secondCheck.ok);
          if (afterSecond.emitBufferedText) {
            flushBufferedText(writer, second.bufferedText);
          }
          if (afterSecond.appendVerificationWarning) {
            flushBufferedText(writer, verificationWarningTextParts("number-check-warning"));
          }
        }
        writer.write({ type: "finish" });

        logAgentV2Request({
          route,
          model: modelLabel,
          steps: first.steps.length + second.steps.length,
          tools: [...toolsCalled],
          usage: second.usage,
          numberCheck: secondCheck,
          compliance: secondCompliance,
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
  compliance: { ok: boolean; reasons: string[] };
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
      compliance: {
        ok: line.compliance.ok,
        reasonCount: line.compliance.reasons.length,
      },
    }),
  );
}