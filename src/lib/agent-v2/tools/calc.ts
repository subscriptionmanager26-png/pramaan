import { allocationDrift } from "@/lib/agent-v2/calc/allocation-drift";
import { cagr, cagrFromDates } from "@/lib/agent-v2/calc/cagr";
import { capitalGainsIndia, type CapitalGainsOutput } from "@/lib/agent-v2/calc/capital-gains";
import { xirr } from "@/lib/agent-v2/calc/xirr";
import { defineTool, fail, ok, MAX_ROWS, type AgentTool } from "@/lib/agent-v2/types";
import { z } from "zod";

const CALC_SOURCE = { name: "pocketedge.calculators" as const };

const ymd = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "date must be YYYY-MM-DD");

const cashflowSchema = z.object({
  date: ymd,
  amount: z.number(),
});

const xirrInput = z.object({
  cashflows: z.array(cashflowSchema).min(2).max(MAX_ROWS),
});

const cagrInput = z
  .object({
    startValue: z.number().positive(),
    endValue: z.number().nonnegative(),
    years: z.number().positive().optional(),
    startDate: ymd.optional(),
    endDate: ymd.optional(),
  })
  .superRefine((v, ctx) => {
    const hasYears = v.years != null;
    const hasDates = v.startDate != null && v.endDate != null;
    if (hasYears === hasDates) {
      ctx.addIssue({
        code: "custom",
        message: "provide either years, or both startDate and endDate",
      });
    }
  });

const lotSchema = z.object({
  buyDate: ymd,
  sellDate: ymd,
  qty: z.number().positive(),
  buyPrice: z.number().nonnegative(),
  sellPrice: z.number().nonnegative(),
  assetClass: z.enum(["listed_equity", "equity_mf"]),
});

const capitalGainsInput = z.object({
  lots: z.array(lotSchema).min(1).max(MAX_ROWS),
  fy: z
    .string()
    .regex(/^\d{4}-\d{2}$/)
    .optional(),
});

const allocationInput = z.object({
  current: z
    .array(
      z.object({
        name: z.string().min(1),
        value: z.number().nonnegative(),
      }),
    )
    .max(MAX_ROWS),
  target: z
    .array(
      z.object({
        name: z.string().min(1),
        pct: z.number().nonnegative(),
      }),
    )
    .max(MAX_ROWS),
});

export const calc_xirr = defineTool({
  name: "calc_xirr",
  description:
    "Annual money-weighted return (XIRR) for irregular cash flows. Amounts are signed (outflows negative).",
  input: xirrInput,
  execute: async (input, _ctx) => {
    try {
      const result = xirr(input.cashflows);
      if (!result.ok) return fail(result.error);
      return ok({ rate: result.rate }, null, CALC_SOURCE);
    } catch {
      return fail("could not compute XIRR");
    }
  },
});

export const calc_cagr = defineTool({
  name: "calc_cagr",
  description:
    "Compound annual growth rate from start/end values. Use years, or startDate and endDate (actual/365).",
  input: cagrInput,
  execute: async (input, _ctx) => {
    try {
      let rate: number;
      if (input.years != null) {
        rate = cagr(input.startValue, input.endValue, input.years);
      } else {
        rate = cagrFromDates(
          input.startValue,
          input.endValue,
          input.startDate!,
          input.endDate!,
        );
      }
      return ok({ rate }, null, CALC_SOURCE);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "could not compute CAGR";
      return fail(msg);
    }
  },
});

export const calc_capital_gains = defineTool({
  name: "calc_capital_gains",
  description:
    "Indicative Indian STCG/LTCG on listed equity and equity mutual funds. Optional fy filters to one financial year.",
  input: capitalGainsInput,
  execute: async (input, _ctx) => {
    try {
      const data: CapitalGainsOutput = capitalGainsIndia(input.lots, input.fy);
      return ok(data, null, CALC_SOURCE);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "could not compute capital gains";
      return fail(msg);
    }
  },
});

export const calc_allocation_drift = defineTool({
  name: "calc_allocation_drift",
  description:
    "Portfolio allocation drift versus targets: current %, target %, drift in percentage points, rupees to rebalance.",
  input: allocationInput,
  execute: async (input, _ctx) => {
    try {
      const data = allocationDrift(input.current, input.target);
      if (data.buckets.length > MAX_ROWS) {
        data.buckets = data.buckets.slice(0, MAX_ROWS);
      }
      return ok(data, null, CALC_SOURCE);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "could not compute allocation drift";
      return fail(msg);
    }
  },
});

export const calcTools: AgentTool[] = [
  calc_xirr,
  calc_cagr,
  calc_capital_gains,
  calc_allocation_drift,
];