"use client";

const EXAMPLE_PROMPTS = [
  "Review my portfolio for concentration risk and sector overlap.",
  "Compare RELIANCE and TCS price trends over the last six months.",
  "Estimate short-term capital gains if I sell 50 INFY shares at today's price.",
  "What's the latest news on HDFC Bank among my holdings?",
] as const;

export function AgentV2EmptyState({
  onPick,
  disabled,
}: {
  onPick: (prompt: string) => void;
  disabled: boolean;
}) {
  return (
    <div className="space-y-4 px-1">
      <div>
        <p className="text-[14px] font-medium text-ink">Ask the PocketEdge analyst</p>
        <p className="mt-1 text-[13px] leading-5 text-ink-2">
          Read-only lookups on your holdings, prices, news, and tax estimates. Invite-only preview.
        </p>
      </div>
      <ul className="grid gap-2 sm:grid-cols-2">
        {EXAMPLE_PROMPTS.map((prompt) => (
          <li key={prompt}>
            <button
              type="button"
              disabled={disabled}
              onClick={() => onPick(prompt)}
              className="w-full rounded-xl border border-line bg-white px-3 py-2.5 text-left text-[13px] leading-5 text-ink-2 transition hover:border-accent/40 hover:bg-accent-2/40 disabled:opacity-50"
            >
              {prompt}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}