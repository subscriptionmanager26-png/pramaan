"use client";

import { useRef, useState, type KeyboardEvent } from "react";

export function AgentV2Composer({
  disabled,
  onSend,
  onStop,
  showStop,
}: {
  disabled: boolean;
  onSend: (text: string) => void;
  onStop: () => void;
  showStop: boolean;
}) {
  const [draft, setDraft] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  function submit() {
    const text = draft.trim();
    if (!text || disabled) return;
    onSend(text);
    setDraft("");
    textareaRef.current?.focus();
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      submit();
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex items-end gap-2">
        <textarea
          ref={textareaRef}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={onKeyDown}
          rows={1}
          disabled={disabled}
          placeholder="Ask about holdings, prices, news, or taxes…"
          className="max-h-36 min-h-[44px] flex-1 resize-y rounded-xl border border-line bg-white px-3 py-2.5 text-[14px] leading-6 text-ink placeholder:text-ink-3 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20 disabled:opacity-60"
        />
        {showStop ? (
          <button
            type="button"
            onClick={() => void onStop()}
            className="shrink-0 rounded-xl border border-line bg-white px-3 py-2.5 text-[13px] font-medium text-ink-2 hover:bg-paper-2"
          >
            Stop
          </button>
        ) : (
          <button
            type="button"
            onClick={submit}
            disabled={disabled || !draft.trim()}
            className="btn-primary shrink-0 !px-4 !py-2.5 text-[13px] disabled:opacity-50"
          >
            Send
          </button>
        )}
      </div>
      <p className="text-center text-[11px] leading-snug text-ink-3">
        Educational information, not investment advice. PocketEdge cannot place trades.
      </p>
    </div>
  );
}