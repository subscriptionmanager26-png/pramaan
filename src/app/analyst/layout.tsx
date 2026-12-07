/** Standalone shell for the agent-v2 analyst: deliberately outside /ai, whose layout redirects into the legacy chat. */
export default function AnalystLayout({ children }: { children: React.ReactNode }) {
  return <div className="flex min-h-0 flex-1 flex-col overflow-hidden">{children}</div>;
}
