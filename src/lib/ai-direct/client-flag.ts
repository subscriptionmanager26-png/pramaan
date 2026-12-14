/**
 * Client side of the direct-AI prototype flag. The toggle shows only when the build has
 * NEXT_PUBLIC_AI_DIRECT_CHAT=1; the server route also needs AI_DIRECT_CHAT=1.
 * Direct mode is the default for accounts the server allows (the toggle opts out per browser);
 * everyone else stays on the personal-agents path, whatever is stored here.
 */
const STORAGE_KEY = "pe:ai-direct-mode";
/** Last access-probe result, so the first paint of an allowed account starts on the fast path. */
const ACCESS_KEY = "pe:ai-direct-allowed";

export function aiDirectChatAvailable(): boolean {
  return process.env.NEXT_PUBLIC_AI_DIRECT_CHAT === "1";
}

export function readDirectModePreference(): boolean {
  try {
    // Unset = on; "0" = the user switched Fast AI off in this browser.
    return window.localStorage.getItem(STORAGE_KEY) !== "0";
  } catch {
    return true;
  }
}

let memoryValue: boolean | null = null;
const listeners = new Set<() => void>();

export function writeDirectModePreference(on: boolean) {
  memoryValue = on;
  try {
    window.localStorage.setItem(STORAGE_KEY, on ? "1" : "0");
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

let accessMemory: boolean | null = null;
const accessListeners = new Set<() => void>();

/** Remember the server's answer to the access probe (and forget it on sign-out with `false`). */
export function rememberDirectAccess(allowed: boolean) {
  if (accessMemory === allowed) return;
  accessMemory = allowed;
  try {
    if (allowed) window.localStorage.setItem(ACCESS_KEY, "1");
    else window.localStorage.removeItem(ACCESS_KEY);
  } catch {
    // ignore
  }
  for (const l of accessListeners) l();
}

export function subscribeDirectAccess(listener: () => void) {
  accessListeners.add(listener);
  return () => {
    accessListeners.delete(listener);
  };
}

export function directAccessSnapshot(): boolean {
  if (!aiDirectChatAvailable()) return false;
  if (accessMemory !== null) return accessMemory;
  try {
    return window.localStorage.getItem(ACCESS_KEY) === "1";
  } catch {
    return false;
  }
}

export function directAccessServerSnapshot(): boolean {
  return false;
}
