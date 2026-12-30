import assert from "node:assert/strict";
import test from "node:test";

import { thinkingPreview, toolLabel } from "@/lib/ai-fast/progress";

test("toolLabel: scheme name lookup", () => {
  const cmd =
    'curl -s "$B/mf_funds?scheme_name=ilike.*parag*flexi*&plan=eq.direct" -H "apikey: $K"';
  assert.equal(toolLabel(cmd), "Looking up Parag Flexi");
});

test("toolLabel: category screen", () => {
  const cmd = 'curl "$B/mf_funds?sebi_category=ilike.*large%20cap*&limit=5"';
  assert.equal(toolLabel(cmd), "Screening large cap funds");
});

test("toolLabel: list categories", () => {
  const cmd = 'curl "$B/mf_funds?select=sebi_category&plan=eq.direct&limit=5000"';
  assert.equal(toolLabel(cmd), "Listing fund categories");
});

test("toolLabel: freshness check", () => {
  const cmd = 'curl "$B/mf_funds?select=as_of_date&order=as_of_date.desc"';
  assert.equal(toolLabel(cmd), "Checking how fresh the data is");
});

test("toolLabel: unknown query", () => {
  const cmd = "curl -s https://example.com/data";
  assert.equal(toolLabel(cmd), "Querying fund data");
});

test("toolLabel: never leaks api key or URL", () => {
  const cmd =
    'B="https://zweqxjeuwwfrlpbuuayg.supabase.co/rest/v1"\nK="sb_publishable_secret"\ncurl -s "$B/mf_funds?scheme_name=ilike.*hdfc*" -H "apikey: $K"';
  const label = toolLabel(cmd);
  assert.ok(!label.includes("supabase"));
  assert.ok(!label.includes("sb_publishable"));
  assert.ok(!label.includes("http"));
  assert.equal(label, "Looking up Hdfc");
});

test("toolLabel: R2 mf sqlite download", () => {
  const cmd = 'mkdir -p /tmp/pe && curl -sfL "$DATA/mf.sqlite.gz" | gunzip > /tmp/pe/mf.sqlite';
  assert.equal(toolLabel(cmd), "Loading today's fund data");
});

test("toolLabel: NAV shard download", () => {
  const cmd = 'curl -sfL "$DATA/nav/12.sqlite.gz" | gunzip > /tmp/pe/nav_12.sqlite';
  assert.equal(toolLabel(cmd), "Loading NAV history");
});

test("toolLabel: python scheme lookup", () => {
  const cmd = `python3 - <<'PY'
import sqlite3
c.execute("SELECT * FROM funds WHERE scheme_name LIKE '%parag%flexi%'")
PY`;
  assert.equal(toolLabel(cmd), "Looking up Parag Flexi");
});

test("toolLabel: python meta freshness", () => {
  const cmd = "python3 - <<'PY'\nSELECT as_of_date FROM meta\nPY";
  assert.equal(toolLabel(cmd), "Checking how fresh the data is");
});

test("toolLabel: python nav crunch", () => {
  const cmd = "python3 - <<'PY'\nSELECT nav_date, nav FROM nav WHERE scheme_code=?\nPY";
  assert.equal(toolLabel(cmd), "Crunching NAV history");
});

test("thinkingPreview: last sentence capped", () => {
  const buf =
    "First thought. Second thought still going. Third sentence is the latest complete one.";
  const prev = thinkingPreview(buf);
  assert.equal(prev, "Third sentence is the latest complete one.");
  assert.ok(prev.length <= 120);
});