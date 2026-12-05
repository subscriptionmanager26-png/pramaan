import type { DynamicToolUIPart, ToolUIPart, UITools } from "ai";
import { getToolName } from "ai";

/** Plain-language verb phrases for agent-v2 tool names (snake_case in the registry). */
const TOOL_ACTION_LABELS: Record<string, string> = {
  get_stock_quotes: "Checked quotes",
  get_quotes: "Checked quotes",
  list_quotes: "Checked quotes",
  get_price_history: "Pulled price history",
  compare_price_trends: "Compared trends",
  get_market_clock: "Checked market clock",
  market_clock: "Checked market clock",
  list_portfolio_holdings: "Loaded holdings",
  list_holdings: "Loaded holdings",
  get_holdings: "Loaded holdings",
  get_portfolio: "Loaded portfolio",
  search_news: "Searched news",
  get_news: "Fetched news",
  list_news: "Fetched news",
  estimate_capital_gains: "Estimated capital gains",
  calculate_capital_gains: "Estimated capital gains",
};

function humanizeToolName(name: string): string {
  const parts = name.split("_").filter(Boolean);
  if (!parts.length) return "Ran lookup";
  const [head, ...rest] = parts;
  const tail = rest.join(" ");
  const verb = head.charAt(0).toUpperCase() + head.slice(1);
  return tail ? `${verb} ${tail}` : verb;
}

export function toolActionLabel(toolName: string): string {
  return TOOL_ACTION_LABELS[toolName] ?? humanizeToolName(toolName);
}

function countLabel(n: number, singular: string, plural: string): string {
  return `${n} ${n === 1 ? singular : plural}`;
}

/** Short detail after the action label, e.g. "3 symbols" — never raw JSON. */
export function toolInputDetail(input: unknown): string | null {
  if (input == null) return null;
  if (typeof input !== "object") return null;
  const record = input as Record<string, unknown>;

  const list =
    record.symbols ??
    record.tickers ??
    record.instruments ??
    record.ticker ??
    record.symbol;
  if (Array.isArray(list) && list.length > 0) {
    const strings = list.filter((x): x is string => typeof x === "string");
    if (strings.length === 1) return strings[0]!;
    if (strings.length > 1) return countLabel(strings.length, "symbol", "symbols");
    return countLabel(list.length, "item", "items");
  }
  if (typeof list === "string" && list.trim()) {
    const trimmed = list.trim();
    return trimmed.length <= 48 ? trimmed : `${trimmed.slice(0, 45)}…`;
  }

  if (typeof record.query === "string" && record.query.trim()) {
    const q = record.query.trim();
    return q.length <= 48 ? q : `${q.slice(0, 45)}…`;
  }

  if (typeof record.isin === "string") return record.isin;
  if (typeof record.name === "string" && record.name.length <= 40) return record.name;

  return null;
}

export function formatToolChipLabel(part: ToolUIPart<UITools> | DynamicToolUIPart): string {
  const name = getToolName(part);
  const action = toolActionLabel(name);
  const detail = toolInputDetail(part.input);
  const done = part.state === "output-available" || part.state === "output-error";
  const running =
    part.state === "input-streaming" ||
    part.state === "input-available" ||
    part.state === "approval-requested" ||
    part.state === "approval-responded";

  if (detail) {
    return `${action} · ${detail}`;
  }
  if (running && !done) {
    return `${action}…`;
  }
  return action;
}

export function isRunningToolPart(part: ToolUIPart<UITools> | DynamicToolUIPart): boolean {
  return (
    part.state === "input-streaming" ||
    part.state === "input-available" ||
    part.state === "approval-requested" ||
    part.state === "approval-responded"
  );
}