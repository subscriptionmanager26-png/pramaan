export type NumberCheckResult = {
  ok: boolean;
  /** Numbers in the answer that match no tool output (as written in the answer). */
  unsourced: string[];
  /** Count of numbers checked. */
  checked: number;
};

const FIGURE_IN_ANSWER = /(?:₹\s*|Rs\.?\s*)?(\d{1,3}(?:,\d{2,3})+(?:\.\d+)?|\d+(?:\.\d+)?)(?:\s*%)?/g;

function collectTextFragments(value: unknown, out: string[]): void {
  if (value == null) return;
  if (typeof value === "string") {
    if (value.trim()) out.push(value);
    return;
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    out.push(String(value));
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) collectTextFragments(item, out);
    return;
  }
  if (typeof value === "object") {
    for (const v of Object.values(value as Record<string, unknown>)) {
      collectTextFragments(v, out);
    }
  }
}

function normalizeNumericToken(raw: string): string[] {
  const stripped = raw.replace(/,/g, "").replace(/\s*%$/, "").trim();
  const variants = new Set<string>([stripped, raw.replace(/,/g, "")]);
  const n = Number.parseFloat(stripped);
  if (!Number.isNaN(n)) {
    variants.add(String(n));
    if (Number.isInteger(n)) variants.add(String(Math.trunc(n)));
    variants.add(n.toFixed(2));
    variants.add(n.toLocaleString("en-IN", { maximumFractionDigits: 2 }));
  }
  return [...variants].filter(Boolean);
}

function figureIsSourced(token: string, haystack: string): boolean {
  const hay = haystack.replace(/,/g, "");
  for (const variant of normalizeNumericToken(token)) {
    if (variant && hay.includes(variant.replace(/,/g, ""))) return true;
  }
  return false;
}

function extractAnswerFigures(answer: string): string[] {
  const found = new Set<string>();
  for (const match of answer.matchAll(FIGURE_IN_ANSWER)) {
    const token = match[1] ?? match[0];
    const trimmed = token.replace(/^(?:₹\s*|Rs\.?\s*)/i, "").trim();
    if (!trimmed) continue;
    if (/^\d{4}$/.test(trimmed) && Number.parseInt(trimmed, 10) >= 1900 && Number.parseInt(trimmed, 10) <= 2099) {
      continue;
    }
    found.add(trimmed);
  }
  return [...found];
}

/**
 * @param answer the model's final answer text (markdown)
 * @param toolOutputs every successful tool result `data` from this run
 * @param systemContext strings from system context the model may legitimately quote (clock, portfolio snapshot)
 */
export function checkNumbers(
  answer: string,
  toolOutputs: unknown[],
  systemContext: string[] = [],
): NumberCheckResult {
  const poolParts: string[] = [];
  for (const line of systemContext) {
    if (line.trim()) poolParts.push(line);
  }
  for (const output of toolOutputs) {
    collectTextFragments(output, poolParts);
  }
  const pool = poolParts.join("\n");
  const figures = extractAnswerFigures(answer);
  const unsourced: string[] = [];
  for (const figure of figures) {
    if (!figureIsSourced(figure, pool)) unsourced.push(figure);
  }
  return { ok: unsourced.length === 0, unsourced, checked: figures.length };
}