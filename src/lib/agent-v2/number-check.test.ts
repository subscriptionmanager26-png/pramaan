import assert from "node:assert/strict";
import test from "node:test";

import { checkNumbers } from "@/lib/agent-v2/number-check";

test("Indian comma grouping is sourced", () => {
  const tools = [{ price: 125000 }];
  const r = checkNumbers("The close was 1,25,000.", tools);
  assert.equal(r.ok, true);
  assert.equal(r.unsourced.length, 0);
});

test("lakh and crore words sourced", () => {
  const tools = [{ aum: 120000, mcap: 34000000 }];
  const r = checkNumbers("AUM is 1.2 lakh and mcap about 3.4 crore.", tools);
  assert.equal(r.ok, true);
});

test("Rs prefix with lakh", () => {
  const tools = [{ value: 550000 }];
  const r = checkNumbers("Valuation Rs 5.5 lakh.", tools);
  assert.equal(r.ok, true);
});

test("percentage from fraction in tools", () => {
  const tools = [{ change: 0.125 }];
  const r = checkNumbers("It rose 12.5% today.", tools);
  assert.equal(r.ok, true);
});

test("rounding tolerance on display decimals", () => {
  const tools = [{ px: 1234.567 }];
  const r = checkNumbers("Price 1234.57.", tools);
  assert.equal(r.ok, true);
});

test("unsourced number flagged", () => {
  const tools = [{ px: 100 }];
  const r = checkNumbers("Price is 999.", tools);
  assert.equal(r.ok, false);
  assert.deepEqual(r.unsourced, ["999"]);
});

test("ignores standalone years", () => {
  const tools: unknown[] = [];
  const r = checkNumbers("IPO in 2024 was notable.", tools);
  assert.equal(r.ok, true);
  assert.equal(r.checked, 0);
});

test("ignores small counts", () => {
  const tools: unknown[] = [];
  const r = checkNumbers("I looked at 5 stocks in the list.", tools);
  assert.equal(r.ok, true);
});

test("ignores numbers inside URLs", () => {
  const tools: unknown[] = [];
  const r = checkNumbers("See https://example.com/path/12345 for details.", tools);
  assert.equal(r.ok, true);
});

test("ignores numbers in code spans", () => {
  const tools: unknown[] = [];
  const r = checkNumbers("Call `fetch(42)` only in docs.", tools);
  assert.equal(r.ok, true);
});

test("collects numbers recursively from tool outputs", () => {
  const tools = [{ rows: [{ label: "PE 24.5%" }, { note: "Rs 1,25,000 crore scale" }] }];
  const r = checkNumbers("PE is 24.5%.", tools);
  assert.equal(r.ok, true);
});

test("list ordinal not flagged", () => {
  const tools: unknown[] = [];
  const r = checkNumbers("1. Gather filings\n2. Read footnotes", tools);
  assert.equal(r.ok, true);
});

test("conservative: close rounded match not flagged", () => {
  const tools = [{ nav: 99.994 }];
  const r = checkNumbers("NAV 99.99.", tools);
  assert.equal(r.ok, true);
});