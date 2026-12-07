"use client";

import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, type UIMessage } from "ai";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";

import { useOptionalAgentShell } from "@/components/agent/agent-shell-context";
import { AgentV2Composer } from "@/components/agent-v2/AgentV2Composer";
import { AgentV2EmptyState } from "@/components/agent-v2/AgentV2EmptyState";
import { AgentV2Messages } from "@/components/agent-v2/AgentV2Messages";

type AccessGate = null | "sign-in" | "invite-only";

function loginUrl(): string {
  const fromEnv = process.env.NEXT_PUBLIC_POCKETEDGE_LOGIN_URL?.trim();
  return fromEnv || "https://www.pocketedge.in";
}

export function AgentV2Chat() {
  const shell = useOptionalAgentShell();
  const [gate, setGate] = useState<AccessGate>(null);

  useEffect(() => {
    if (shell && !shell.activeAdvisorId) {
      shell.setActiveAdvisor("general");
    }
  }, [shell]);

  const fetchWithGate = useCallback(async (input: RequestInfo | URL, init?: RequestInit) => {
    const res = await fetch(input, init);
    if (res.status === 401) {
      setGate("sign-in");
      throw new Error("Sign in required");
    }
    if (res.status === 403) {
      setGate("invite-only");
      throw new Error("Invite only");
    }
    return res;
  }, []);

  const transport = useMemo(
    () =>
      new DefaultChatTransport<UIMessage>({
        api: "/api/agent-v2/chat",
        credentials: "include",
        fetch: fetchWithGate,
      }),
    [fetchWithGate],
  );

  const { messages, sendMessage, status, stop, error, clearError, regenerate } = useChat<UIMessage>({
    transport,
  });

  const busy = status === "submitted" || status === "streaming";
  const streaming = busy;

  const send = useCallback(
    (text: string) => {
      if (!text.trim() || busy) return;
      void sendMessage({ text });
    },
    [busy, sendMessage],
  );

  const onRetry = useCallback(() => {
    clearError();
    void regenerate();
  }, [clearError, regenerate]);

  if (gate === "sign-in") {
    return (
      <div className="flex min-h-[min(70vh,480px)] flex-1 items-center justify-center px-4 py-10">
        <p className="max-w-sm text-center text-[14px] leading-6 text-ink-2">
          Sign in to use the PocketEdge analyst{" "}
          <Link href={loginUrl()} className="font-semibold text-accent underline-offset-4 hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    );
  }

  if (gate === "invite-only") {
    return (
      <div className="flex min-h-[min(70vh,480px)] flex-1 items-center justify-center px-4 py-10">
        <p className="max-w-sm text-center text-[14px] leading-6 text-ink-2">
          The analyst is not available for your account right now.
        </p>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="shrink-0 border-b border-line px-3 py-3 sm:px-4">
        <h1 className="text-headline text-ink">PocketEdge analyst</h1>
        <p className="mt-0.5 text-[13px] text-ink-2">Preview · read-only market data</p>
      </div>

      <div className="flex min-h-0 flex-1 flex-col">
        {!messages.length ? (
          <div className="px-3 pt-4 sm:px-4">
            <AgentV2EmptyState onPick={send} disabled={busy} />
          </div>
        ) : null}

        <AgentV2Messages messages={messages} streaming={streaming && messages.length > 0} />

        {error ? (
          <div className="flex shrink-0 flex-wrap items-center gap-2 border-t border-rose-100 bg-rose-50/80 px-3 py-2 sm:px-4">
            <p className="flex-1 text-[13px] text-rose-800">
              {error.message || "Something went wrong. Try again."}
            </p>
            <button
              type="button"
              onClick={onRetry}
              className="rounded-lg border border-rose-200 bg-white px-2.5 py-1 text-[12px] font-medium text-rose-900 hover:bg-rose-50"
            >
              Retry
            </button>
          </div>
        ) : null}

        <div className="shrink-0 border-t border-line p-3 sm:p-4">
          <AgentV2Composer
            disabled={busy}
            onSend={send}
            onStop={() => void stop()}
            showStop={busy}
          />
        </div>
      </div>
    </div>
  );
}