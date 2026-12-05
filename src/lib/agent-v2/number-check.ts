export type NumberCheckResult = {
  ok: boolean;
  /** Numbers in the answer that match no tool output (as written in the answer). */
  unsourced: string[];
  /** Count of numbers checked. */
  checked: number;
};

type ExtractedNumber = {
  text: string;
  value: number;
  isPercent: boolean;
  decimals: number;
  start: number;
  end: number;
  /** When set, `value` is absolute; match tool figures at this unit’s display precision too. */
  scaleMult?: number;
};

const MONTH_NAMES =
  /\b(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b/i;

function countDecimals(raw: string): number {
  const noPercent = raw.replace(/%/g, "");
  const m = /\.(\d+)/.exec(noPercent.replace(/,/g, ""));
  return m ? m[1].length : 0;
}

function parseNumericToken(raw: string, allowNegative = true): number | null {
  let s = raw.trim();
  if (!s) return null;
  const neg = allowNegative && /^-/.test(s);
  s = s.replace(/^[-+₹$Rs\.\s]+/i, "").replace(/\s+/g, "");
  if (!s) return null;
  const compact = s.replace(/,/g, "");
  if (!/^[\d.]+$/.test(compact)) return null;
  const n = Number(compact);
  if (!Number.isFinite(n)) return null;
  return neg ? -n : n;
}

function scaleWordMultiplier(word: string | undefined): number | null {
  if (!word) return 1;
  const w = word.toLowerCase();
  if (w === "k") return 1_000;
  if (w === "lakh" || w === "lac" || w === "l") return 100_000;
  if (w === "crore" || w === "cr") return 10_000_000;
  return null;
}

function stripIgnoredRegions(answer: string): { text: string; mask: boolean[] } {
  const mask = Array.from(answer, () => true);
  const regions: { start: number; end: number }[] = [];

  const patterns: RegExp[] = [
    /```[\s\S]*?```/g,
    /`[^`]+`/g,
    /https?:\/\/[^\s)>\]]+/gi,
    /\bwww\.[^\s)>\]]+/gi,
  ];

  for (const re of patterns) {
    re.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = re.exec(answer))) {
      regions.push({ start: m.index, end: m.index + m[0].length });
    }
  }

  for (const r of regions) {
    for (let i = r.start; i < r.end; i++) mask[i] = false;
  }

  return { text: answer, mask };
}

function maskedSlice(answer: string, mask: boolean[], start: number, end: number): boolean {
  for (let i = start; i < end; i++) {
    if (!mask[i]) return false;
  }
  return true;
}

function extractFromAnswer(answer: string): ExtractedNumber[] {
  const { mask } = stripIgnoredRegions(answer);
  const found: ExtractedNumber[] = [];
  const seen = new Set<string>();

  const push = (
    text: string,
    value: number,
    isPercent: boolean,
    start: number,
    end: number,
    scaleMult?: number,
  ) => {
    if (!maskedSlice(answer, mask, start, end)) return;
    const key = `${start}:${text}`;
    if (seen.has(key)) return;
    seen.add(key);
    const numericPart =
      /(-?\d[\d,]*(?:\.\d+)?)/.exec(text.replace(/^[₹$Rs.\s]+/i, ""))?.[1] ?? text;
    found.push({
      text,
      value,
      isPercent,
      decimals: countDecimals(numericPart),
      start,
      end,
      scaleMult,
    });
  };

  const moneyRe =
    /(?:₹|Rs\.?)\s*(-?\d[\d,]*(?:\.\d+)?)\s*(lakh|lac|l|crore|cr|k)?\b|(-?\d[\d,]*(?:\.\d+)?)\s*(lakh|lac|l|crore|cr)\b/gi;
  let m: RegExpExecArray | null;
  while ((m = moneyRe.exec(answer))) {
    const num = m[1] ?? m[3];
    const scale = m[2] ?? m[4];
    const base = parseNumericToken(num);
    const mult = scaleWordMultiplier(scale);
    if (base == null || mult == null) continue;
    const value = base * mult;
    const unitMult = scale ? mult : undefined;
    push(m[0], value, false, m.index, m.index + m[0].length, unitMult);
  }

  const pctRe = /(-?\d[\d,]*(?:\.\d+)?)\s*%/g;
  while ((m = pctRe.exec(answer))) {
    const base = parseNumericToken(m[1]);
    if (base == null) continue;
    push(m[0], base, true, m.index, m.index + m[0].length);
  }

  const numRe =
    /-?(?:\d{1,3}(?:,\d{2})*(?:,\d{3})|\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?/g;
  while ((m = numRe.exec(answer))) {
    const start = m.index;
    const end = start + m[0].length;
    if (!maskedSlice(answer, mask, start, end)) continue;
    if (found.some((f) => start >= f.start && end <= f.end)) continue;
    if (end < answer.length && answer[end] === "%") continue;
    const tail = answer.slice(end, end + 8).toLowerCase();
    if (/^\s*(lakh|lac|l|crore|cr|k)\b/.test(tail)) continue;

    const value = parseNumericToken(m[0]);
    if (value == null) continue;
    push(m[0], value, false, start, end);
  }

  return found.sort((a, b) => a.start - b.start);
}

function isYearStandalone(text: string, value: number, answer: string, start: number): boolean {
  if (text.includes(",")) return false;
  if (value < 1900 || value > 2100 || !Number.isInteger(value)) return false;
  const before = answer[start - 1] ?? " ";
  const after = answer[start + text.length] ?? " ";
  return !/\d/.test(before) && !/\d/.test(after);
}

function isDateLike(text: string, answer: string, start: number, end: number): boolean {
  const ctx = answer.slice(Math.max(0, start - 16), Math.min(answer.length, end + 16));
  if (MONTH_NAMES.test(ctx)) return true;
  if (/\d{1,2}[/-]\d{1,2}/.test(ctx)) return true;
  if (/\d{4}-\d{2}-\d{2}/.test(ctx)) return true;
  return false;
}

function isListOrdinal(ex: ExtractedNumber, answer: string): boolean {
  const lineStart = answer.lastIndexOf("\n", ex.start - 1) + 1;
  const prefix = answer.slice(lineStart, ex.start);
  if (prefix.trim().length > 0) return false;
  return /^\.\s/.test(answer.slice(ex.end));
}

function isSmallCount(text: string, value: number, answer: string, end: number): boolean {
  if (value < 0 || value > 10 || !Number.isInteger(value)) return false;
  const after = answer.slice(end, end + 24).trimStart();
  if (/^(?:stocks?|shares?|items?|funds?|ETFs?|holdings?|positions?|lines?|points?|factors?|reasons?|ways?|times?|years?|quarters?|months?)\b/i.test(after)) {
    return true;
  }
  if (Math.abs(value) <= 10 && !/[,.%]/.test(text) && text.length <= 2) {
    const before = answer.slice(Math.max(0, end - 30), end);
    if (/\b(?:top|among|about|around|over|under|first|last)\s*$/i.test(before)) return true;
  }
  return false;
}

function shouldIgnore(ex: ExtractedNumber, answer: string): boolean {
  if (isYearStandalone(ex.text, ex.value, answer, ex.start)) return true;
  if (isDateLike(ex.text, answer, ex.start, ex.end)) return true;
  if (isListOrdinal(ex, answer)) return true;
  if (isSmallCount(ex.text, ex.value, answer, ex.end)) return true;
  return false;
}

function collectToolNumbers(value: unknown, out: number[]): void {
  if (value == null) return;
  if (typeof value === "number") {
    if (Number.isFinite(value)) out.push(value);
    return;
  }
  if (typeof value === "string") {
    for (const ex of extractFromAnswer(value)) {
      out.push(ex.value);
    }
    const plain = parseNumericToken(value.replace(/,/g, ""), true);
    if (plain != null && /^-?\d+(?:\.\d+)?$/.test(value.trim().replace(/,/g, ""))) {
      out.push(plain);
    }
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) collectToolNumbers(item, out);
    return;
  }
  if (typeof value === "object") {
    for (const v of Object.values(value as Record<string, unknown>)) {
      collectToolNumbers(v, out);
    }
  }
}

function valuesMatchNumeric(
  answerVal: number,
  toolVal: number,
  decimals: number,
  isPercent: boolean,
): boolean {
  const factor = 10 ** decimals;
  const roundedTool = Math.round(toolVal * factor) / factor;
  const roundedAnswer = Math.round(answerVal * factor) / factor;
  if (roundedTool === roundedAnswer) return true;
  if (Math.abs(roundedTool - roundedAnswer) < 10 ** -Math.max(decimals, 2)) return true;
  if (isPercent) {
    const asPct = Math.round(toolVal * 100 * factor) / factor;
    if (asPct === roundedAnswer) return true;
    const asFrac = Math.round((answerVal / 100) * (factor * 100)) / (factor * 100);
    if (Math.abs(asFrac - toolVal) < 1e-9) return true;
  } else {
    const pctCandidate = Math.round(toolVal * 100 * factor) / factor;
    if (pctCandidate === roundedAnswer && Math.abs(toolVal) <= 1) return true;
  }
  return false;
}

function valuesMatch(ex: ExtractedNumber, toolVal: number): boolean {
  const { value: answerVal, decimals, isPercent, scaleMult } = ex;
  if (scaleMult != null && scaleMult > 1) {
    const answerUnit = answerVal / scaleMult;
    const toolAsUnit = toolVal / scaleMult;
    if (valuesMatchNumeric(answerUnit, toolAsUnit, decimals, false)) return true;
    if (valuesMatchNumeric(answerUnit, toolVal, decimals, false)) return true;
  }
  return valuesMatchNumeric(answerVal, toolVal, decimals, isPercent);
}

function isSourced(ex: ExtractedNumber, toolNumbers: number[]): boolean {
  for (const t of toolNumbers) {
    if (valuesMatch(ex, t)) return true;
  }
  return false;
}

/**
 * Owned by the number-checker task.
 * @param answer the model's final answer text (markdown)
 * @param toolOutputs every successful tool result `data` (and calculator outputs) from this conversation
 * @param systemContext text the model was given directly (market clock line, portfolio snapshot); its figures count as sourced
 */
export function checkNumbers(
  answer: string,
  toolOutputs: unknown[],
  systemContext: string[] = [],
): NumberCheckResult {
  const toolNumbers: number[] = [];
  for (const out of [...toolOutputs, ...systemContext]) collectToolNumbers(out, toolNumbers);

  const extracted = extractFromAnswer(answer);
  const unsourced: string[] = [];
  let checked = 0;

  for (const ex of extracted) {
    if (shouldIgnore(ex, answer)) continue;
    checked += 1;
    if (!isSourced(ex, toolNumbers)) unsourced.push(ex.text);
  }

  return { ok: unsourced.length === 0, unsourced, checked };
}