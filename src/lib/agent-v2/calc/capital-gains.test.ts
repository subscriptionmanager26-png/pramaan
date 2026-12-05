import assert from "node:assert/strict";
import test from "node:test";

import { capitalGainsIndia } from "@/lib/agent-v2/calc/capital-gains";

const eqLot = (over: Record<string, unknown> = {}) => ({
  buyDate: "2022-01-10",
  sellDate: "2024-08-01",
  qty: 10,
  buyPrice: 100,
  sellPrice: 200,
  assetClass: "listed_equity" as const,
  ...over,
});

test("holding on 12-month anniversary is short term", () => {
  const out = capitalGainsIndia([
    eqLot({ buyDate: "2023-01-15", sellDate: "2024-01-15", qty: 1, buyPrice: 100, sellPrice: 150 }),
  ]);
  assert.equal(out.lots[0]!.term, "short");
});

test("day after 12-month anniversary is long term", () => {
  const out = capitalGainsIndia([
    eqLot({ buyDate: "2023-01-15", sellDate: "2024-01-16", qty: 1, buyPrice: 100, sellPrice: 150 }),
  ]);
  assert.equal(out.lots[0]!.term, "long");
});

test("sale on 2024-07-23 uses 20% STCG", () => {
  const out = capitalGainsIndia([
    eqLot({ buyDate: "2024-01-01", sellDate: "2024-07-23", qty: 1, buyPrice: 100, sellPrice: 200 }),
  ]);
  assert.equal(out.totals.estimatedTaxInr, 20);
});

test("sale before 2024-07-23 uses 15% STCG", () => {
  const out = capitalGainsIndia([
    eqLot({ buyDate: "2024-01-01", sellDate: "2024-07-22", qty: 1, buyPrice: 100, sellPrice: 200 }),
  ]);
  assert.equal(out.totals.estimatedTaxInr, 15);
});

test("LTCG exemption across lots in FY", () => {
  const out = capitalGainsIndia([
    eqLot({
      buyDate: "2022-06-01",
      sellDate: "2024-01-10",
      qty: 500,
      buyPrice: 100,
      sellPrice: 200,
    }),
    eqLot({
      buyDate: "2022-06-01",
      sellDate: "2024-03-01",
      qty: 200,
      buyPrice: 100,
      sellPrice: 150,
    }),
  ]);
  assert.equal(out.totals.ltcgExemptionUsedInr, 60_000);
  assert.equal(out.totals.estimatedTaxInr, 0);
});