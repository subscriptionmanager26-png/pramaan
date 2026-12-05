"use client";

import type { UIMessage } from "ai";
import { useEffect, useRef } from "react";

import { AgentMarkdown } from "@/components/agent/chat/AgentMarkdown";
import { AgentV2ToolChips } from "@/components/agent-v2/AgentV2ToolChips";

function textFromMessage(message: UIMessage): string {
  return message.parts
    .filter((part): part is { type: "text"; text: string } => part.type === "text")
    .map((part) => part.text)
    .join("");
}

export function AgentV2Messages({
  messages,
  streaming,
}: {
  messages: UIMessage[];
  streaming: boolean;
}) {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, streaming]);

  return (
  <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-3 py-4 sm:px-4">
    {messages.map((message) => {
      const text = textFromMessage(message);
      if (message.role === "user") {
        return (
          <div key={message.id} className="ml-auto w-full max-w-[min(100%,38rem)]">
            <div className="rounded-2xl border-2 border-accent/35 bg-accent-2 px-3 py-2.5 shadow-[4px_4px_0_rgba(47,87,255,0.14)] ring-1 ring-accent/10 sm:px-4 sm:py-3">
              <p className="text-[14px] font-medium leading-7 whitespace-pre-wrap text-ink [overflow-wrap:anywhere] sm:text-[15px]">
                {text}
              </p>
            </div>
          </div>
        );
      }

      if (message.role === "assistant") {
        return (
          <div key={message.id} className="max-w-[min(100%,42rem)] space-y-1">
            {text ? (
              <div className="text-[14px] sm:text-[15px]">
                <AgentMarkdown text={text} />
              </div>
            ) : null}
            <AgentV2ToolChips message={message} />
          </div>
        );
      }

      return null;
    })}
    {streaming ? (
      <p className="flex items-center gap-2 text-[13px] text-ink-3" role="status" aria-live="polite">
        <span className="inline-block size-3.5 animate-spin rounded-full border-2 border-line border-t-accent" />
        Thinking…
      </p>
    ) : null}
    <div ref={bottomRef} />
  </div>
  );
}