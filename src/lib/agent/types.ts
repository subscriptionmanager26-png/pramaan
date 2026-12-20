export type UiBlock =
  | { kind: "markdown"; text: string }
  | { kind: "card"; title: string; body?: string; tone?: string; fields?: { label: string; value: string }[] }
  | {
      kind: "table";
      title?: string;
      /** `percent` = fraction (0.125) or legacy points if |v|>1.5; `percent_pts` = already in % (9.22). */
      columns: { key: string; label: string; format?: string }[];
      rows: Record<string, string | number | null>[];
    }
  | {
      kind: "chart";
      title?: string;
      chartType: string;
      xKey: string;
      series: { key: string; label: string }[];
      data: Record<string, string | number>[];
    };

export type OrderRequest = {
  exchange: string;
  symbol: string;
  side: string;
  quantity: number;
  orderType: string;
  price?: number;
  product: string;
};

export type PortfolioHoldingDraft = {
  ticker: string;
  qty: number;
  avg?: number;
  name?: string;
  /** Origin of the line: zerodha | manual | upload | agent */
  source?: string;
  assetType?: string;
};

export type AgentAction =
  | { kind: "connection_login"; service: string; url: string; message?: string }
  | { kind: "order_confirmation"; orderId: string; order: OrderRequest; rationale: string; expiresAt: string }
  | {
      kind: "portfolio_confirmation";
      proposalId: string;
      mode: "replace" | "merge";
      holdings: PortfolioHoldingDraft[];
      summary: string;
      expiresAt: string;
    };

export type OrderState = { status: string; brokerOrderId?: string };

export type JobAttachment = {
  id: string;
  name: string;
  kind: string;
  size: number;
};

export type AgentMessage = {
  id: string;
  threadId: string;
  text: string;
  attachments?: JobAttachment[];
  status: "working" | "completed" | "failed";
  createdAt: string;
  completedAt?: string;
  blocks: UiBlock[];
  actions: AgentAction[];
  error?: string;
  /** Client-side progress labels while streaming. */
  steps?: string[];
  /** Live sub-line under the current step (thinking preview). */
  stepDetail?: string;
  /** Typical seconds for this reply (shown next to elapsed timer). */
  expectedSeconds?: number;
  /** Idempotency key for this send — used to recover after browser abort. */
  clientSendId?: string;
};
