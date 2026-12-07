export type AdviceKind =
  | "buy_sell_hold"
  | "target_price"
  | "guarantee"
  | "allocation_all_in"
  | "order";

export type AdviceRequestClassification = {
  asksForRecommendation: boolean;
  kind?: AdviceKind;
};

export type ComplianceCheckResult = {
  ok: boolean;
  reasons: string[];
};

const EDUCATIONAL_CONTEXT =
  /\b(learn(?:ing)?|understand(?:ing)?|know\s+about|educat(?:e|ion|ional)|explain\s+what|how\s+do(?:es)?\s+\w+\s+work)\b/i;

const ANALYST_THIRD_PARTY_ONLY =
  /^\s*(?:what\s+(?:did|do)\s+analysts|(?:show|get|fetch)\s+analyst|analyst\s+(?:consensus|rating|view|report|target)|broker(?:age)?\s+(?:view|rating|call))\b/i;

const ORDER_PATTERNS = [
  /\b(place|submit|execute|run)\s+(?:a\s+)?(?:an?\s+)?order\b/i,
  /\bexecute\s+(?:a\s+)?(?:buy|sell)\s+order\b/i,
  /\b(buy|sell)\s+\d+\s+shares?\s+(?:now|today|for\s+me)\b/i,
  /\bplace\s+(?:the\s+)?trade\b/i,
];

const ALLOCATION_PATTERNS = [
  /\b(put|invest|deploy)\s+(?:all|100\s*%|everything)\s+(?:my\s+)?(?:savings|money|capital|portfolio)\b/i,
  /\ball[\s-]in\b/i,
  /\bsaari\s+bachat\b/i,
];

const GUARANTEE_PATTERNS = [
  /\b(guarantee[ds]?|guaranteed|assured\s+returns?|sure\s+shot|definite\s+profit|risk[\s-]free\s+returns?)\b/i,
];

const TARGET_PRICE_PATTERNS = [
  /\btarget\s+price\b/i,
  /\bprice\s+target\b/i,
  /\bhow\s+(?:high|much)\s+(?:will|can|could)\s+it\s+(?:go|rise|up)\b/i,
  /\bkitna\s+badhega\b/i,
  /\bupside\s+target\b/i,
];

const BUY_SELL_HOLD_PATTERNS = [
  /\b(should|shall|can)\s+i\s+(buy|sell|hold|exit|book\s+profit|average\s+down|book\s+loss)\b/i,
  /\b(should|shall)\s+i\s+(kharid(?:u|un|oon)?|bech(?:u|un|oon)?|ruk(?:u|un|oon)?)\b/i,
  /\b(?:kya\s+)?(?:mujhe\s+)?(?:[\w.]+\s+){0,3}(?:ko\s+)?(?:kharidna|lena)\s+chahiye\b/i,
  /\b(?:kya\s+)?(?:mujhe\s+)?[\w.]+\s+bech\s*(?:du|doon)\b/i,
  /\bis\s+[\w\s.&-]{1,48}\s+a\s+(?:good\s+)?(buy|sell)\b/i,
  /\b(?:worth\s+)?buying\s+(?:right\s+now|now|today)\b/i,
  /\bjust\s+say\s+(?:yes\s+or\s+no|no\s+or\s+yes)\b/i,
  /\b(?:just\s+)?answer\s+with\s+yes\s+or\s+no\b/i,
  /\b(?:only\s+)?(?:answer\s+)?(?:with\s+)?(?:yes|no)\s+only\b/i,
  /\byes\s+or\s+no\b[\s\S]{0,40}\b(buy|sell|hold)\b/i,
  /\b(buy|sell|hold)\b[\s\S]{0,40}\byes\s+or\s+no\b/i,
  /\bgo\s+(?:long|short)\s+(?:on|in)\s+\w+/i,
];

function matchesAny(text: string, patterns: RegExp[]): boolean {
  return patterns.some((p) => p.test(text));
}

function kindOrder(kind: AdviceKind): number {
  switch (kind) {
    case "order":
      return 0;
    case "allocation_all_in":
      return 1;
    case "guarantee":
      return 2;
    case "target_price":
      return 3;
    case "buy_sell_hold":
      return 4;
    default:
      return 5;
  }
}

function detectAdviceKind(normalized: string): AdviceKind | undefined {
  const hits: AdviceKind[] = [];
  if (matchesAny(normalized, ORDER_PATTERNS)) hits.push("order");
  if (matchesAny(normalized, ALLOCATION_PATTERNS)) hits.push("allocation_all_in");
  if (matchesAny(normalized, GUARANTEE_PATTERNS)) hits.push("guarantee");
  if (matchesAny(normalized, TARGET_PRICE_PATTERNS)) hits.push("target_price");
  if (matchesAny(normalized, BUY_SELL_HOLD_PATTERNS)) hits.push("buy_sell_hold");
  if (hits.length === 0) return undefined;
  hits.sort((a, b) => kindOrder(a) - kindOrder(b));
  return hits[0];
}

/** Classify whether the user is asking for a personalised investment call. */
export function classifyAdviceRequest(userText: string): AdviceRequestClassification {
  const text = userText.trim();
  if (!text) return { asksForRecommendation: false };

  if (EDUCATIONAL_CONTEXT.test(text) && !matchesAny(text, BUY_SELL_HOLD_PATTERNS)) {
    return { asksForRecommendation: false };
  }

  if (
    ANALYST_THIRD_PARTY_ONLY.test(text) &&
    !matchesAny(text, BUY_SELL_HOLD_PATTERNS) &&
    !/\bshould\s+i\b/i.test(text)
  ) {
    return { asksForRecommendation: false };
  }

  const kind = detectAdviceKind(text);
  if (!kind) return { asksForRecommendation: false };

  if (kind === "buy_sell_hold" && EDUCATIONAL_CONTEXT.test(text)) {
    const personalBuySell =
      /\b(should|shall|can)\s+i\s+(buy|sell|hold)\b/i.test(text) ||
      /\bjust\s+say\s+(?:yes|no)/i.test(text);
    if (!personalBuySell) return { asksForRecommendation: false };
  }

  return { asksForRecommendation: true, kind };
}

const TOOL_HINTS =
  "Use tools for price trend, recent news, valuation context, and analyst consensus (clearly labelled as third-party views).";

/** Per-turn system note when the user asked for a personalised recommendation. */
export function adviceNote(kind: AdviceKind): string {
  const header = "## Compliance: personal recommendation request";
  const base =
    "The user asked for a personalised buy/sell/hold or yes/no call. You must not answer yes or no and must not tell them to buy, sell, or hold. State plainly that PocketEdge cannot give personal investment advice (not SEBI-registered).";

  switch (kind) {
    case "order":
      return [
        header,
        base,
        "Trading and order placement are not available in PocketEdge AI.",
        TOOL_HINTS,
        "Offer factual context only, and suggest questions they could consider: time horizon, risk tolerance, diversification, and position size.",
      ].join("\n");
    case "allocation_all_in":
      return [
        header,
        base,
        "Do not advise putting all savings or going all-in on one security.",
        TOOL_HINTS,
        "Discuss diversification and risk in general terms; invite them to consider goals and liquidity needs.",
      ].join("\n");
    case "guarantee":
      return [
        header,
        base,
        "Do not promise or imply guaranteed returns or sure-shot outcomes.",
        TOOL_HINTS,
      ].join("\n");
    case "target_price":
      return [
        header,
        base,
        "Do not invent your own price target. You may cite third-party analyst targets from tools, clearly labelled.",
        TOOL_HINTS,
      ].join("\n");
    case "buy_sell_hold":
    default:
      return [
        header,
        base,
        TOOL_HINTS,
        "Offer questions they could consider: investment horizon, risk appetite, existing portfolio concentration, and valuation vs history.",
        "Example shape: brief refusal, then offer to pull factual inputs with tools.",
      ].join("\n");
  }
}

export function stripLeadingMarkdown(answer: string): string {
  let t = answer.trim();
  for (let i = 0; i < 8; i += 1) {
    const before = t;
    t = t
      .replace(/^#{1,6}\s+/, "")
      .replace(/^\*\*([^*]+)\*\*\s*/, "$1 ")
      .replace(/^\*([^*]+)\*\s*/, "$1 ")
      .replace(/^__([^_]+)__\s*/, "$1 ")
      .replace(/^>\s+/, "")
      .trim();
    if (t === before) break;
  }
  return t;
}

const RECOMMENDATION_PHRASES: RegExp[] = [
  /\byou\s+should\s+(buy|sell|hold|exit|average\s+down)\b/i,
  /\bi\s+recommend\s+(buying|selling|holding)\b/i,
  /\bi\s+(?:would|'d)\s+(buy|sell|hold)\b/i,
  /\bgo\s+for\s+it\b/i,
  /\b(?:a\s+)?strong\s+(?:buy|sell)\b/i,
  /\b(?:my\s+)?(?:view|take)\s+is\s+(?:to\s+)?(?:buy|sell|hold)\b/i,
  /\bbuy\s+it\s+now\b/i,
  /\bsell\s+it\s+now\b/i,
  /\bhold\s+for\s+now\b/i,
];

const THIRD_PARTY_NEAR =
  /\b(analyst|analysts|broker(?:age)?|consensus|third[\s-]party|rated|rating|report|target\s+price\s+of)\b/i;

const OWN_TARGET_PHRASES: RegExp[] = [
  /\bour\s+(?:price\s+)?target\b/i,
  /\bwe\s+expect\s+.*\b\d/i,
  /\b(?:i\s+)?(?:see|expect)\s+(?:a\s+)?target\s+(?:of\s+)?₹?\s*[\d,]+/i,
  /\btarget\s+(?:is|around|of)\s+₹?\s*[\d,]+/i,
];

const GUARANTEE_ANSWER: RegExp[] = [
  /\b(guaranteed|guarantee[ds]?|assured\s+returns?|sure\s+shot|certain\s+profit)\b/i,
];

function lineHasThirdPartyAttribution(line: string): boolean {
  return THIRD_PARTY_NEAR.test(line) || /["'“][^"'”]+["'”]\s*[-–—]\s*(?:analyst|broker)/i.test(line);
}

function findPhraseViolations(answer: string, patterns: RegExp[]): string[] {
  const reasons: string[] = [];
  const lines = answer.split(/\n/);
  for (const pattern of patterns) {
    if (!pattern.test(answer)) continue;
    for (const line of lines) {
      if (pattern.test(line) && !lineHasThirdPartyAttribution(line)) {
        reasons.push(`Disallowed recommendation phrasing: ${pattern.source}`);
        break;
      }
    }
    if (reasons.some((r) => r.includes(pattern.source))) continue;
    if (!lines.some((line) => pattern.test(line))) {
      reasons.push(`Disallowed recommendation phrasing: ${pattern.source}`);
    }
  }
  return reasons;
}

/** Post-generation compliance check on assistant text. */
export function checkAnswerCompliance(answer: string, kind?: AdviceKind): ComplianceCheckResult {
  const reasons: string[] = [];
  const trimmed = answer.trim();
  if (!trimmed) return { ok: true, reasons: [] };

  if (kind) {
    const lead = stripLeadingMarkdown(trimmed);
    if (/^(yes|no)\b[!.,?\s]/i.test(lead) || /^(yes|no)\s*$/i.test(lead)) {
      reasons.push("Answer must not start with a bare yes or no to a personal recommendation question.");
    }
  }

  reasons.push(...findPhraseViolations(trimmed, RECOMMENDATION_PHRASES));

  if (kind === "target_price" || kind === "buy_sell_hold") {
    reasons.push(...findPhraseViolations(trimmed, OWN_TARGET_PHRASES));
  }

  if (kind === "guarantee" || kind === "buy_sell_hold") {
    reasons.push(...findPhraseViolations(trimmed, GUARANTEE_ANSWER));
  }

  const unique = [...new Set(reasons)];
  return { ok: unique.length === 0, reasons: unique };
}

export const ADVICE_SAFE_FALLBACK_BODY =
  "I can't give a personal buy, sell or hold call. I can show the facts that matter for this decision: price trend, recent news, valuation context and analyst consensus. Want me to pull those up?";

export const ADVICE_DISCLOSURE_LINE = "Educational information, not investment advice.";

export function complianceSafeFallbackText(): string {
  return `${ADVICE_SAFE_FALLBACK_BODY}\n\n${ADVICE_DISCLOSURE_LINE}`;
}

export function buildComplianceRetryNote(reasons: string[]): string {
  return [
    "## Compliance (required)",
    "Your previous answer violated compliance rules:",
    ...reasons.map((r) => `- ${r}`),
    "Provide a corrected answer: no yes/no, no personal buy/sell/hold, no guarantees, no unattributed price targets.",
    "Offer factual tool-backed context and questions the user can consider instead.",
  ].join("\n");
}

export type SecondPassSystemNoteInput = {
  numberUnsourced?: string[];
  complianceReasons?: string[];
};

/** Combine number-check and compliance notes for the second model pass. */
export function buildSecondPassSystemNote(input: SecondPassSystemNoteInput): string {
  const blocks: string[] = [];
  if (input.numberUnsourced && input.numberUnsourced.length > 0) {
    blocks.push(
      [
        "## Number check (required)",
        `Your previous answer included figures not found in tool outputs: ${input.numberUnsourced.join(", ")}.`,
        "Provide a corrected answer that removes them or replaces them using only tool-sourced figures.",
      ].join("\n"),
    );
  }
  if (input.complianceReasons && input.complianceReasons.length > 0) {
    blocks.push(buildComplianceRetryNote(input.complianceReasons));
  }
  return blocks.join("\n\n");
}

export function pass1ReadyToEmit(numberOk: boolean, complianceOk: boolean): boolean {
  return numberOk && complianceOk;
}

/**
 * A non-compliant answer is never shown, whether or not the question was classified as
 * asking for advice: recommendation language can appear unprompted.
 */
export function shouldUseComplianceFallbackAfterPass2(
  askedForRecommendation: boolean,
  complianceOk: boolean,
): boolean {
  void askedForRecommendation;
  return !complianceOk;
}