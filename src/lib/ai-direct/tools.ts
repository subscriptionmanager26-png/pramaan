import { jsonSchema, tool as aiTool, type ToolSet } from "ai";
import { z } from "zod";

import { allTools } from "@/lib/agent-v2/registry";
import type { ToolContext } from "@/lib/agent-v2/types";
import type { AgentAction, PortfolioHoldingDraft, UiBlock } from "@/lib/agent/types";
import type { AgentStreamEvent } from "@/lib/agent/sse";
import { kiteHttpCall } from "@/lib/zerodha/kite-mcp-http";
import { KiteMcpConsentRequired, KiteMcpUnauthorized } from "@/lib/zerodha/kite-mcp-oauth";

import { listUserAgents } from "@/lib/ai-direct/agents-store";
import { getTask } from "@/lib/ai-direct/agents-store";
import { settleAndDeliver, startSpecialistTask } from "@/lib/ai-direct/delegate";
import { cursorConfigured, safeErrorText } from "@/lib/ai-direct/cursor";
import { getSpecialist, listSpecialists } from "@/lib/ai-direct/specialists";
import {
  memoryForget,
  memorySave,
  memorySearch,
  memoryUpdate,
} from "@/lib/ai-direct/store";
import { cardBlock, chartBlock, safeLoginUrl, tableBlock } from "@/lib/ai-direct/ui-blocks";

export type DirectEmit = (event: AgentStreamEvent) => void;

export type DirectToolRuntime = {
  ctx: ToolContext;
  emit: DirectEmit;
  zerodha: boolean;
  blocks: UiBlock[];
  actions: AgentAction[];
  threadId: string;
  assistantMessageId: string;
  startedTasks: Array<{ taskId: string; specialistName: string }>;
};

/** Provider-neutral tool definition (JSON Schema input), adapted to the AI SDK below. */
export type DirectToolDef = {
  name: string;
  description: string;
  input_schema: Record<string, unknown> & { type: "object" };
};

export type DirectTool = {
  def: DirectToolDef;
  run: (input: unknown, rt: DirectToolRuntime) => Promise<{ content: string; isError?: boolean }>;
};

const MAX_TITLE = 120;
const MAX_CONTENT = 2000;

export const ZERODHA_READ_TOOLS = [
  "get_profile",
  "get_margins",
  "get_holdings",
  "get_positions",
  "get_mf_holdings",
  "get_orders",
  "get_trades",
  "get_order_history",
  "get_order_trades",
  "get_quotes",
  "get_ltp",
  "get_ohlc",
  "get_historical_data",
  "search_instruments",
  "get_gtts",
  "get_mf_orders",
  "get_mf_sips",
] as const;

const SECRET_RE = /password|otp|\bpin\b/i;
const LONG_DIGITS_RE = /\d{9,}/;

export function memoryRejection(text: string): string | undefined {
  if (SECRET_RE.test(text)) return "Do not store passwords, OTPs, PINs, or similar secrets in memory.";
  if (LONG_DIGITS_RE.test(text)) return "Do not store long numeric codes or account numbers in memory.";
  return undefined;
}

function invalidInput(issues: z.ZodError["issues"]): { isError: true; content: string } {
  const first = issues.slice(0, 3).map((i) => ({ path: i.path, message: i.message }));
  return { isError: true, content: JSON.stringify({ INVALID_INPUT: first }) };
}

function zodObjectSchema(schema: z.ZodType): DirectToolDef["input_schema"] {
  const raw = z.toJSONSchema(schema) as Record<string, unknown>;
  const rest = { ...raw };
  delete rest.$schema;
  return rest as DirectToolDef["input_schema"];
}

function toolDef(name: string, description: string, schema: z.ZodType): DirectToolDef {
  return { name, description, input_schema: zodObjectSchema(schema) };
}

const labelSchema = z.object({ label: z.string().max(80) });

// Shapes and wording follow the personal-agents MCP tools so prompts and rendering stay identical.
const cellSchema = z.union([z.string(), z.number(), z.boolean(), z.null()]);

const showTableSchema = z.object({
  title: z.string().optional(),
  columns: z
    .array(
      z.object({
        key: z.string(),
        label: z.string(),
        format: z
          .enum(["text", "number", "currency", "percent", "percent_pts"])
          .optional()
          .describe(
            "percent: fractions (0.125 = 12.5%). percent_pts: already in % points (9.22 = 9.22%), e.g. MF screener CAGR.",
          ),
      }),
    )
    .max(12),
  rows: z.array(z.record(z.string(), cellSchema)).max(200),
});

const showChartSchema = z.object({
  title: z.string().optional(),
  chart_type: z.enum(["line", "bar", "area"]).optional(),
  x_key: z.string().describe("Field in each data point used for the x axis, e.g. 'date'."),
  series: z.array(z.object({ key: z.string(), label: z.string() })).max(6),
  data: z.array(z.record(z.string(), cellSchema)).max(1000),
});

const showCardSchema = z.object({
  title: z.string(),
  body: z.string().optional(),
  tone: z.enum(["info", "success", "warning"]).optional(),
  fields: z
    .array(z.object({ label: z.string(), value: z.union([z.string(), z.number()]) }))
    .max(12)
    .optional(),
});

const requestLoginSchema = z.object({
  service: z.string(),
  url: z.string(),
  message: z.string().optional(),
});

const proposeOrderSchema = z.object({
  exchange: z.enum(["NSE", "BSE"]).optional(),
  symbol: z.string(),
  side: z.enum(["BUY", "SELL"]),
  quantity: z.number().int().min(1),
  order_type: z.enum(["MARKET", "LIMIT"]).optional(),
  price: z.number().optional(),
  product: z.enum(["CNC", "MIS"]).optional(),
  rationale: z.string(),
});

const proposePortfolioSchema = z.object({
  mode: z.enum(["replace", "merge"]).optional(),
  summary: z.string(),
  holdings: z.array(z.record(z.string(), z.unknown())),
});

const memorySearchSchema = z.object({
  query: z.string().optional(),
  kind: z.string().optional(),
  limit: z.number().min(1).max(50).optional(),
});

const memorySaveSchema = z.object({
  title: z.string().max(MAX_TITLE),
  content: z.string().max(MAX_CONTENT),
  kind: z.string().optional(),
  importance: z.number().int().min(1).max(5).optional(),
});

const memoryUpdateSchema = z.object({
  id: z.string(),
  title: z.string().max(MAX_TITLE).optional(),
  content: z.string().max(MAX_CONTENT).optional(),
  kind: z.string().optional(),
  importance: z.number().int().min(1).max(5).optional(),
});

const memoryForgetSchema = z.object({ id: z.string() });

const zerodhaSchema = z.object({
  tool: z.enum(ZERODHA_READ_TOOLS),
  args: z.record(z.string(), z.unknown()).optional(),
});

const SYMBOL_RE = /^[A-Z0-9&_.-]{1,30}$/;

function normalizePortfolioHoldings(raw: unknown[]): PortfolioHoldingDraft[] {
  const byTicker = new Map<string, PortfolioHoldingDraft>();
  for (const row of raw) {
    if (!row || typeof row !== "object") continue;
    const r = row as Record<string, unknown>;
    const ticker = typeof r.ticker === "string" ? r.ticker.trim().toUpperCase() : "";
    const qty = typeof r.qty === "number" ? r.qty : Number(r.qty);
    if (!ticker || !Number.isFinite(qty) || qty < 0) continue;
    const draft: PortfolioHoldingDraft = { ticker, qty };
    if (typeof r.avg === "number" && Number.isFinite(r.avg) && r.avg > 0) draft.avg = r.avg;
    const name = typeof r.name === "string" ? r.name.trim() : "";
    if (name) draft.name = name.slice(0, 120);
    const source = typeof r.source === "string" ? r.source.trim().toLowerCase() : "";
    if (source) draft.source = source.slice(0, 32);
    const assetType =
      typeof r.assetType === "string"
        ? r.assetType.trim().toLowerCase()
        : typeof r.asset_type === "string"
          ? r.asset_type.trim().toLowerCase()
          : "";
    if (assetType) draft.assetType = assetType.slice(0, 32);
    byTicker.set(ticker, draft);
  }
  return [...byTicker.values()];
}

function agentV2DirectTools(): DirectTool[] {
  return allTools().map((tool) => ({
    def: toolDef(tool.name, tool.description, tool.input),
    run: async (input, rt) => {
      try {
        const parsed = tool.input.safeParse(input);
        if (!parsed.success) return invalidInput(parsed.error.issues);
        const result = await tool.execute(parsed.data, rt.ctx);
        return { content: JSON.stringify(result), isError: !result.ok };
      } catch {
        return { isError: true, content: "Tool failed." };
      }
    },
  }));
}

const builtInTools: DirectTool[] = [
  {
    def: toolDef("update_status", "Tell the client what you are doing right now. Short, present tense.", labelSchema),
    run: async (input, rt) => {
      try {
        const parsed = labelSchema.safeParse(input);
        if (!parsed.success) return invalidInput(parsed.error.issues);
        const label = parsed.data.label.trim();
        if (!label) return { isError: true, content: JSON.stringify({ error: "label is required" }) };
        rt.emit({ type: "status", label });
        return { content: "ok" };
      } catch {
        return { isError: true, content: "Tool failed." };
      }
    },
  },
  {
    def: toolDef(
      "show_table",
      "Show the client a table (holdings, metrics, comparisons). Prefer this over markdown tables. Rows are objects keyed by column key. Cells in a percent column are fractions: 0.125 shows as 12.5%.",
      showTableSchema,
    ),
    run: async (input, rt) => {
      try {
        const parsed = showTableSchema.safeParse(input);
        if (!parsed.success) return invalidInput(parsed.error.issues);
        const result = tableBlock(parsed.data as Record<string, unknown>);
        if ("error" in result) return { isError: true, content: result.error };
        rt.blocks.push(result.block);
        rt.emit({ type: "block", block: result.block });
        return { content: "shown" };
      } catch {
        return { isError: true, content: "Tool failed." };
      }
    },
  },
  {
    def: toolDef("show_chart", "Show a chart, e.g. a backtest equity curve or allocation over time.", showChartSchema),
    run: async (input, rt) => {
      try {
        const parsed = showChartSchema.safeParse(input);
        if (!parsed.success) return invalidInput(parsed.error.issues);
        const result = chartBlock(parsed.data as Record<string, unknown>);
        if ("error" in result) return { isError: true, content: result.error };
        rt.blocks.push(result.block);
        rt.emit({ type: "block", block: result.block });
        return { content: "shown" };
      } catch {
        return { isError: true, content: "Tool failed." };
      }
    },
  },
  {
    def: toolDef("show_card", "Show a highlighted summary card (key numbers, a verdict, a warning).", showCardSchema),
    run: async (input, rt) => {
      try {
        const parsed = showCardSchema.safeParse(input);
        if (!parsed.success) return invalidInput(parsed.error.issues);
        const result = cardBlock(parsed.data as Record<string, unknown>);
        if ("error" in result) return { isError: true, content: result.error };
        rt.blocks.push(result.block);
        rt.emit({ type: "block", block: result.block });
        return { content: "shown" };
      } catch {
        return { isError: true, content: "Tool failed." };
      }
    },
  },
  {
    def: toolDef(
      "request_login",
      "Ask the client to log in to a service, then stop and wait for their next message.",
      requestLoginSchema,
    ),
    run: async (input, rt) => {
      try {
        const parsed = requestLoginSchema.safeParse(input);
        if (!parsed.success) return invalidInput(parsed.error.issues);
        const service = parsed.data.service.trim().slice(0, 60);
        const url = safeLoginUrl(parsed.data.url);
        if (!service || !url) {
          return { isError: true, content: JSON.stringify({ error: "service and an https url are required" }) };
        }
        const action: AgentAction = {
          kind: "connection_login",
          service,
          url,
          message: parsed.data.message?.slice(0, 300),
        };
        rt.actions.push(action);
        rt.emit({ type: "action_required", action });
        return { content: "ok" };
      } catch {
        return { isError: true, content: "Tool failed." };
      }
    },
  },
  {
    def: toolDef(
      "propose_order",
      "Propose a stock order. This does NOT place it: the client reviews and places it themselves. The only way to trade. One proposal per instrument per message.",
      proposeOrderSchema,
    ),
    run: async (input, rt) => {
      try {
        const parsed = proposeOrderSchema.safeParse(input);
        if (!parsed.success) return invalidInput(parsed.error.issues);
        const exchange = parsed.data.exchange ?? "NSE";
        const orderType = parsed.data.order_type ?? "MARKET";
        const product = parsed.data.product ?? "CNC";
        const symbol = parsed.data.symbol.trim().toUpperCase();
        if (!SYMBOL_RE.test(symbol)) {
          return { isError: true, content: JSON.stringify({ error: "invalid symbol" }) };
        }
        if (orderType === "LIMIT" && (parsed.data.price ?? 0) <= 0) {
          return { isError: true, content: JSON.stringify({ error: "LIMIT orders require price > 0" }) };
        }
        const rationale = parsed.data.rationale.trim();
        const title = `Proposed: ${parsed.data.side} ${parsed.data.quantity} ${symbol}`;
        const body = `${rationale}\n\nNot placed. Review and place it in your broker app — one-tap confirm is not wired in this preview.`;
        const card = cardBlock({
          title,
          tone: "info",
          fields: [
            { label: "Exchange", value: exchange },
            { label: "Type", value: orderType },
            { label: "Price", value: orderType === "LIMIT" ? String(parsed.data.price) : "Market" },
            { label: "Product", value: product },
          ],
          body,
        });
        if ("error" in card) return { isError: true, content: card.error };
        rt.blocks.push(card.block);
        rt.emit({ type: "block", block: card.block });
        return {
          content: JSON.stringify({
            proposed: { exchange, symbol, side: parsed.data.side, quantity: parsed.data.quantity, order_type: orderType, price: parsed.data.price, product },
            status: "not_placed",
            note: "Tell the client this is a proposal only; nothing was placed.",
          }),
        };
      } catch {
        return { isError: true, content: "Tool failed." };
      }
    },
  },
  {
    def: toolDef(
      "propose_portfolio_holdings",
      "Propose an update to the client's CURRENT HOLDINGS book (ticker + quantity, optional avg cost). Does NOT save until they confirm in the Portfolio app. Use after parsing a statement, CSV, paste, or their edit instructions. Prefer mode=replace for a full book from a statement; mode=merge to add/change specific lines.",
      proposePortfolioSchema,
    ),
    run: async (input, rt) => {
      try {
        const parsed = proposePortfolioSchema.safeParse(input);
        if (!parsed.success) return invalidInput(parsed.error.issues);
        const summary = parsed.data.summary.trim();
        if (!summary) return { isError: true, content: JSON.stringify({ error: "summary is required" }) };
        const mode = parsed.data.mode === "merge" ? "merge" : "replace";
        const holdings = normalizePortfolioHoldings(parsed.data.holdings);
        if (!holdings.length) {
          return { isError: true, content: JSON.stringify({ error: "holdings must include at least one ticker with qty." }) };
        }
        const proposalId = `pfprop_${crypto.randomUUID().replace(/-/g, "")}`;
        const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
        const action: AgentAction = {
          kind: "portfolio_confirmation",
          proposalId,
          mode,
          holdings,
          summary: summary.slice(0, 500),
          expiresAt,
        };
        rt.actions.push(action);
        rt.emit({ type: "action_required", action });
        return {
          content: JSON.stringify({
            proposal_id: proposalId,
            mode,
            lines: holdings.length,
            status: "awaiting_client_confirmation",
            note: "Not saved. Tell the client to review and confirm on the Portfolio page.",
          }),
        };
      } catch {
        return { isError: true, content: "Tool failed." };
      }
    },
  },
  {
    def: toolDef(
      "memory_search",
      "Search this client's long-term memory. Use it before answering when earlier context might matter. Returns entries with ids.",
      memorySearchSchema,
    ),
    run: async (input, rt) => {
      try {
        const parsed = memorySearchSchema.safeParse(input);
        if (!parsed.success) return invalidInput(parsed.error.issues);
        const found = await memorySearch(rt.ctx, parsed.data);
        return { content: JSON.stringify({ memories: found }) };
      } catch {
        return { isError: true, content: "Tool failed." };
      }
    },
  },
  {
    def: toolDef(
      "memory_save",
      "Store something worth remembering about this client. You choose the kind (e.g. preference, goal, fact, holding, episode) and importance 1-5. Never store credentials.",
      memorySaveSchema,
    ),
    run: async (input, rt) => {
      try {
        const parsed = memorySaveSchema.safeParse(input);
        if (!parsed.success) return invalidInput(parsed.error.issues);
        const rejection = memoryRejection(`${parsed.data.title}\n${parsed.data.content}`);
        if (rejection) return { isError: true, content: JSON.stringify({ error: rejection }) };
        const saved = await memorySave(rt.ctx, parsed.data);
        return { content: JSON.stringify({ saved }) };
      } catch {
        return { isError: true, content: "Tool failed." };
      }
    },
  },
  {
    def: toolDef("memory_update", "Revise an existing memory (merge new facts, correct it, change importance).", memoryUpdateSchema),
    run: async (input, rt) => {
      try {
        const parsed = memoryUpdateSchema.safeParse(input);
        if (!parsed.success) return invalidInput(parsed.error.issues);
        const rejection = memoryRejection(`${parsed.data.title ?? ""}\n${parsed.data.content ?? ""}`);
        if (rejection) return { isError: true, content: JSON.stringify({ error: rejection }) };
        const updated = await memoryUpdate(rt.ctx, parsed.data.id, parsed.data);
        if (!updated) return { isError: true, content: JSON.stringify({ error: "No memory with that id." }) };
        return { content: JSON.stringify({ updated }) };
      } catch {
        return { isError: true, content: "Tool failed." };
      }
    },
  },
  {
    def: toolDef("memory_forget", "Delete a memory that is wrong, outdated or merged into another.", memoryForgetSchema),
    run: async (input, rt) => {
      try {
        const parsed = memoryForgetSchema.safeParse(input);
        if (!parsed.success) return invalidInput(parsed.error.issues);
        const ok = await memoryForget(rt.ctx, parsed.data.id);
        return ok
          ? { content: JSON.stringify({ forgotten: parsed.data.id }) }
          : { isError: true, content: JSON.stringify({ error: "No memory with that id." }) };
      } catch {
        return { isError: true, content: "Tool failed." };
      }
    },
  },
];

const zerodhaTool: DirectTool = {
  def: toolDef(
    "zerodha",
    "Read-only access to the client's linked Zerodha account (holdings, orders, quotes, etc.). To trade, use propose_order.",
    zerodhaSchema,
  ),
  run: async (input, rt) => {
    try {
      const parsed = zerodhaSchema.safeParse(input);
      if (!parsed.success) return invalidInput(parsed.error.issues);
      const result = await kiteHttpCall(rt.ctx.userId, parsed.data.tool, parsed.data.args ?? {}, { timeoutMs: 20_000 });
      const text = (result.content ?? [])
        .map((c) => c.text ?? "")
        .join("\n")
        .slice(0, 40_000);
      const suffix = text.length >= 40_000 ? "\n\n[truncated]" : "";
      return { content: text + suffix, isError: Boolean(result.isError) };
    } catch (e) {
      if (e instanceof KiteMcpUnauthorized || e instanceof KiteMcpConsentRequired) {
        return {
          isError: true,
          content:
            "Zerodha login needed: ask the client to log in to Zerodha from the Connections button and resend their message.",
        };
      }
      return { isError: true, content: "Tool failed." };
    }
  },
};

function specialistKindEnum(): [string, ...string[]] {
  const kinds = listSpecialists().map((s) => s.kind);
  return kinds.length ? (kinds as [string, ...string[]]) : ["mf"];
}

function specialistTools(): DirectTool[] {
  const kindEnum = specialistKindEnum();
  const delegateSchema = z.object({
    kind: z.enum(kindEnum),
    task: z.string().min(10).max(8000),
    agent_id: z.string().uuid().optional(),
  });
  const checkTaskSchema = z.object({ task_id: z.string().uuid() });

  return [
    {
      def: toolDef(
        "list_specialists",
        "List specialist cloud analysts and this client's standing agents. Agents are reused for follow-ups within the same day; older agents are retired automatically because their fund data snapshot is dated.",
        z.object({}),
      ),
      run: async (_input, rt) => {
        const catalog = listSpecialists().map((s) => ({
          kind: s.kind,
          name: s.name,
          description: s.description,
          typicalMinutes: s.typicalMinutes,
        }));
        const agents = await listUserAgents(rt.ctx);
        const payload = {
          specialists: catalog,
          your_agents: agents.map((a) => ({
            id: a.id,
            kind: a.kind,
            title: a.title,
            summary: a.summary,
            status: a.status,
            last_used_at: a.last_used_at,
          })),
          note: "Reuse a listed agent of the same kind for same-day follow-ups so it keeps conversation context. Older agents are not listed because their fund data snapshot is dated.",
        };
        return { content: JSON.stringify(payload) };
      },
    },
    {
      def: toolDef(
        "delegate_to_specialist",
        "Hand a self-contained research brief to a specialist cloud agent (fund names, horizon, what to compare). Max two per message.",
        delegateSchema,
      ),
      run: async (input, rt) => {
        const parsed = delegateSchema.safeParse(input);
        if (!parsed.success) return invalidInput(parsed.error.issues);
        if (!getSpecialist(parsed.data.kind)) {
          return { isError: true, content: JSON.stringify({ error: `Unknown specialist kind: ${parsed.data.kind}` }) };
        }
        if (parsed.data.task.trim().length < 10) {
          return { isError: true, content: JSON.stringify({ error: "Task is too short." }) };
        }
        if (rt.startedTasks.length >= 2) {
          return { isError: true, content: JSON.stringify({ error: "At most two specialist delegations per message." }) };
        }
        try {
          const started = await startSpecialistTask(rt.ctx, {
            kind: parsed.data.kind,
            task: parsed.data.task,
            agentId: parsed.data.agent_id,
            threadId: rt.threadId,
            assistantMessageId: rt.assistantMessageId,
          });
          rt.startedTasks.push({ taskId: started.taskId, specialistName: started.specialistName });
          rt.emit({ type: "status", label: `${started.specialistName} is working…` });
          return {
            content: `Started (task ${started.taskId}). It usually takes ${started.typicalMinutes} minutes. Tell the user what you asked for and that the result will appear here; meanwhile you may share general context but no fund numbers.`,
          };
        } catch (e) {
          const msg = e instanceof Error ? e.message : "Could not start specialist task.";
          console.error(
            "[ai-direct] specialist start failed",
            JSON.stringify({ kind: parsed.data.kind, reuse: Boolean(parsed.data.agent_id), error: safeErrorText(e) }),
          );
          return { isError: true, content: JSON.stringify({ error: msg }) };
        }
      },
    },
    {
      def: toolDef("check_specialist_task", "Poll one delegated specialist task by id and return status or result.", checkTaskSchema),
      run: async (input, rt) => {
        const parsed = checkTaskSchema.safeParse(input);
        if (!parsed.success) return invalidInput(parsed.error.issues);
        const row = await getTask(rt.ctx, parsed.data.task_id);
        if (!row) return { isError: true, content: JSON.stringify({ error: "No task with that id." }) };
        const settled = await settleAndDeliver(rt.ctx, row);
        if (!settled.done) {
          return { content: JSON.stringify({ task_id: row.id, status: "running" }) };
        }
        return {
          content: JSON.stringify({
            task_id: row.id,
            status: settled.ok ? "completed" : "failed",
            result: settled.result,
          }),
        };
      },
    },
  ];
}

export function buildDirectTools(opts: { zerodha: boolean; specialists?: boolean }): DirectTool[] {
  const tools = [...agentV2DirectTools(), ...builtInTools];
  if (opts.zerodha) tools.push(zerodhaTool);
  if (opts.specialists && cursorConfigured()) tools.push(...specialistTools());
  return tools;
}

/**
 * AI SDK ToolSet for streamText. Each tool still validates its own input with zod inside `run`
 * (the JSON Schema here is only what the model sees), never throws, and returns plain text.
 */
export function toAiSdkToolSet(tools: DirectTool[], rt: DirectToolRuntime): ToolSet {
  const set: ToolSet = {};
  for (const t of tools) {
    set[t.def.name] = aiTool({
      description: t.def.description,
      inputSchema: jsonSchema(t.def.input_schema),
      execute: async (input: unknown) => {
        const out = await t.run(input, rt);
        return out.isError ? `ERROR: ${out.content}` : out.content;
      },
    });
  }
  return set;
}
