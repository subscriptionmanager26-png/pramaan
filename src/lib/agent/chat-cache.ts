import type { AgentMessage } from "@/lib/agent/types";

/**
 * Last-seen chat history per thread, so reopening a chat paints instantly and the server copy
 * replaces it in the background. Kept in localStorage (survives new tabs and restarts) for a week,
 * capped to the newest messages, and wiped on sign-out (`clearChatCache()`).
 */
const TTL_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_MESSAGES = 40;
const PREFIX = "pe:agent-chat:";
const VERSION = "v3";
const LAST_USER_KEY = `${PREFIX}last-user`;

/** "agent" = personal-agents chat, "direct" = Fast AI. Same thread id, different histories. */
export type ChatCacheMode = "agent" | "direct";

type CachePayload = {
  updatedAt: number;
  messages: AgentMessage[];
};

/** Survives React remounts during draft→?t= navigation before storage is readable. */
const memorySeeds = new Map<string, CachePayload>();

function memKey(mode: ChatCacheMode, threadId: string) {
  return `${mode}:${threadId}`;
}

function keyFor(mode: ChatCacheMode, userId: string, threadId: string) {
  return `${PREFIX}${VERSION}:${mode}:${userId}:${threadId}`;
}

function storage(): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** The signed-in user id from the last write, so the first paint needn't wait for the auth session. */
function lastUserId(): string {
  try {
    return storage()?.getItem(LAST_USER_KEY) ?? "";
  } catch {
    return "";
  }
}

/**
 * Cached history for a thread: `null` when nothing is cached, `[]` when the thread is known to be empty.
 * Pass `userId` when known; otherwise the last signed-in user on this browser is used.
 */
export function readChatCache(
  userId: string,
  threadId: string,
  mode: ChatCacheMode = "agent",
): AgentMessage[] | null {
  if (!threadId) return null;
  const mem = memorySeeds.get(memKey(mode, threadId));
  if (mem && Date.now() - mem.updatedAt <= TTL_MS) return mem.messages;
  const store = storage();
  const uid = userId || lastUserId();
  if (!store || !uid) return null;
  try {
    const raw = store.getItem(keyFor(mode, uid, threadId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachePayload;
    if (!parsed || !Array.isArray(parsed.messages) || typeof parsed.updatedAt !== "number") return null;
    if (Date.now() - parsed.updatedAt > TTL_MS) {
      store.removeItem(keyFor(mode, uid, threadId));
      return null;
    }
    return parsed.messages;
  } catch {
    return null;
  }
}

export function writeChatCache(
  userId: string,
  threadId: string,
  messages: AgentMessage[],
  mode: ChatCacheMode = "agent",
) {
  if (!threadId) return;
  // Messages are newest-first; keep only what the first screen needs.
  const payload: CachePayload = { updatedAt: Date.now(), messages: messages.slice(0, MAX_MESSAGES) };
  memorySeeds.set(memKey(mode, threadId), payload);
  const store = storage();
  if (!store || !userId) return;
  try {
    store.setItem(LAST_USER_KEY, userId);
    store.setItem(keyFor(mode, userId, threadId), JSON.stringify(payload));
  } catch {
    // quota / private mode: the in-memory seed still helps within this tab
  }
}

/** Forget cached chats: one thread, or everything (call on sign-out so a shared browser keeps nothing). */
export function clearChatCache(userId?: string, threadId?: string) {
  if (threadId) {
    memorySeeds.delete(memKey("agent", threadId));
    memorySeeds.delete(memKey("direct", threadId));
  } else {
    memorySeeds.clear();
  }
  if (typeof window === "undefined") return;
  const stores: Storage[] = [];
  try {
    stores.push(window.localStorage, window.sessionStorage); // sessionStorage held the v2 cache
  } catch {
    // ignore
  }
  for (const store of stores) {
    try {
      if (userId && threadId) {
        for (const mode of ["agent", "direct"] as const) store.removeItem(keyFor(mode, userId, threadId));
        continue;
      }
      for (let i = store.length - 1; i >= 0; i--) {
        const k = store.key(i);
        if (k?.startsWith(PREFIX)) store.removeItem(k);
      }
    } catch {
      // ignore
    }
  }
}

/**
 * Call with the signed-in user id (or null when signed out). Clears every cached chat when the browser's
 * cached history belongs to a different account, so the instant first paint never shows someone else's chat.
 */
export function noteChatCacheUser(userId: string | null) {
  const store = storage();
  if (!store) return;
  const last = lastUserId();
  if (!userId) {
    if (last) clearChatCache();
    return;
  }
  if (last && last !== userId) clearChatCache();
  try {
    store.setItem(LAST_USER_KEY, userId);
  } catch {
    // ignore
  }
}
