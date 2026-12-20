export function isMfAdvisorThread(advisorId: string, threadId: string): boolean {
  return advisorId === "mf" || threadId === "adv_mf" || threadId.startsWith("adv_mf_");
}

export function mfFastAgentTitle(threadId: string): string {
  return `thread:${threadId}`;
}