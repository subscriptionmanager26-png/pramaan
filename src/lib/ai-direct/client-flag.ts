/**
 * Client side of the direct-AI prototype flag. The toggle shows only when the build has
 * NEXT_PUBLIC_AI_DIRECT_CHAT=1; the server route also needs AI_DIRECT_CHAT=1.
 * The personal-agents path stays the default: direct mode is opt-in per browser.
 */
const STORAGE_KEY = "pe:ai-direct-mode";

export function aiDirectChatAvailable(): boolean {
  return process.env.NEXT_PUBLIC_AI_DIRECT_CHAT === "1";
}

export function readDirectModePreference(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

let memoryValue: boolean | null = null;
const listeners = new Set<() => void>();

export function writeDirectModePreference(on: boolean) {
  memoryValue = on;
  try {
    if (on) window.localStorage.setItem(STORAGE_KEY, "1");
    else window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Private mode / blocked storage: the toggle still works for this page view.
  }
  for (const l of listeners) l();
}

/** useSyncExternalStore adapter: server renders "off", the client reads the stored choice. */
export function subscribeDirectMode(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function directModeSnapshot(): boolean {
  if (!aiDirectChatAvailable()) return false;
  return memoryValue ?? readDirectModePreference();
}

export function directModeServerSnapshot(): boolean {
  return false;
}
