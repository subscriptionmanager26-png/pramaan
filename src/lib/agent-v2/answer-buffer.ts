import type { UIMessageChunk } from "ai";

export const NUMBER_CHECK_VERIFICATION_LINE =
  "Some figures above could not be matched to a data source; please verify them.";

export function isTextStreamPart(chunk: UIMessageChunk): boolean {
  return chunk.type === "text-start" || chunk.type === "text-delta" || chunk.type === "text-end";
}

export type BufferedTextFlushDecision = {
  /** Whether buffered text parts from this pass should be written to the client. */
  emitBufferedText: boolean;
  /** Append a short verification line after pass-2 text when the checker still fails. */
  appendVerificationWarning: boolean;
};

/**
 * Pure policy for when to release buffered assistant text after a number-check pass.
 */
export function decideBufferedTextFlush(pass: 1 | 2, checkOk: boolean): BufferedTextFlushDecision {
  if (pass === 1) {
    return { emitBufferedText: checkOk, appendVerificationWarning: false };
  }
  return { emitBufferedText: true, appendVerificationWarning: !checkOk };
}

export function verificationWarningTextParts(id: string): UIMessageChunk[] {
  return [
    { type: "text-start", id },
    { type: "text-delta", id, delta: `\n\n${NUMBER_CHECK_VERIFICATION_LINE}` },
    { type: "text-end", id },
  ];
}