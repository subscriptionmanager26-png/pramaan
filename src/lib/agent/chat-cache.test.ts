import assert from "node:assert/strict";
import { before, beforeEach, test } from "node:test";

import type { AgentMessage } from "@/lib/agent/types";

class MemoryStorage {
  private map = new Map<string, string>();
  get length() {
    return this.map.size;
  }
  key(i: number) {
    return [...this.map.keys()][i] ?? null;
  }
  getItem(k: string) {
    return this.map.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.map.set(k, String(v));
  }
  removeItem(k: string) {
    this.map.delete(k);
  }
}

const g = globalThis as unknown as { window: { localStorage: MemoryStorage; sessionStorage: MemoryStorage } };
g.window = { localStorage: new MemoryStorage(), sessionStorage: new MemoryStorage() };

type CacheModule = typeof import("@/lib/agent/chat-cache");
let readChatCache: CacheModule["readChatCache"];
let writeChatCache: CacheModule["writeChatCache"];
let clearChatCache: CacheModule["clearChatCache"];
let noteChatCacheUser: CacheModule["noteChatCacheUser"];

before(async () => {
  ({ readChatCache, writeChatCache, clearChatCache, noteChatCacheUser } = await import("@/lib/agent/chat-cache"));
});

const msg = (id: string): AgentMessage => ({ id, role: "user", status: "completed", blocks: [] }) as unknown as AgentMessage;

beforeEach(() => {
  clearChatCache();
});

test("persists per user and mode; Fast AI and personal-agents histories stay apart", () => {
  writeChatCache("u1", "adv_mf", [msg("a")], "direct");
  writeChatCache("u1", "adv_mf", [msg("b")], "agent");
  assert.deepEqual(readChatCache("u1", "adv_mf", "direct")?.map((m) => m.id), ["a"]);
  assert.deepEqual(readChatCache("u1", "adv_mf", "agent")?.map((m) => m.id), ["b"]);
  assert.ok(g.window.localStorage.length >= 2);
});

test("null when nothing cached, [] when the thread is known empty", () => {
  assert.equal(readChatCache("u1", "t_none", "direct"), null);
  writeChatCache("u1", "t_empty", [], "direct");
  assert.deepEqual(readChatCache("u1", "t_empty", "direct"), []);
});

test("first paint works without a user id once one was recorded", () => {
  writeChatCache("u1", "adv_mf", [msg("a")], "direct");
  clearChatCacheMemoryOnly();
  assert.deepEqual(readChatCache("", "adv_mf", "direct")?.map((m) => m.id), ["a"]);
});

test("caps stored history to the newest 40 messages", () => {
  writeChatCache("u1", "long", Array.from({ length: 55 }, (_, i) => msg(String(i))), "agent");
  const got = readChatCache("u1", "long", "agent") ?? [];
  assert.equal(got.length, 40);
  assert.equal(got[0]?.id, "0");
});

test("sign-out or a different account clears everything", () => {
  writeChatCache("u1", "adv_mf", [msg("a")], "direct");
  noteChatCacheUser("u2");
  clearChatCacheMemoryOnly();
  assert.equal(readChatCache("", "adv_mf", "direct"), null);
  assert.equal(readChatCache("u1", "adv_mf", "direct"), null);

  writeChatCache("u2", "adv_mf", [msg("b")], "direct");
  noteChatCacheUser(null);
  clearChatCacheMemoryOnly();
  assert.equal(readChatCache("u2", "adv_mf", "direct"), null);
});

/** Simulates a fresh page load: storage survives, the in-tab memory seed does not. */
function clearChatCacheMemoryOnly() {
  const ls = g.window.localStorage;
  const saved: [string, string][] = [];
  for (let i = 0; i < ls.length; i++) {
    const k = ls.key(i)!;
    saved.push([k, ls.getItem(k)!]);
  }
  clearChatCache();
  for (const [k, v] of saved) ls.setItem(k, v);
}
