export type NumberCheckResult = {
  ok: boolean;
  /** Numbers in the answer that match no tool output (as written in the answer). */
  unsourced: string[];
  /** Count of numbers checked. */
  checked: number;
};

/**
 * Owned by the number-checker task.
 * @param answer the model's final answer text (markdown)
 * @param toolOutputs every successful tool result `data` (and calculator outputs) from this conversation
 */
export function checkNumbers(answer: string, toolOutputs: unknown[]): NumberCheckResult {
  void answer;
  void toolOutputs;
  return { ok: true, unsourced: [], checked: 0 };
}
