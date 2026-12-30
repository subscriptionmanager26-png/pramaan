export function isMfAdvisorThread(advisorId: string, threadId: string): boolean {
  return advisorId === "mf" || threadId === "adv_mf" || threadId.startsWith("adv_mf_");
}

export function mfFastAgentTitle(threadId: string): string {
  return `thread:${threadId}`;
}

export const MF_USER_FAST_AGENT_TITLE = "user:mf";

export const MF_HELPER_FAST_AGENT_TITLE = "helper:mf";