import { z } from "zod";

/**
 * Finance allocation scaling.
 *
 * An employee can be a member of several projects. Each membership currently
 * creates a 100% allocation, so an employee on two projects sits at 200% — over
 * capacity. Finance can "scale to 100%": proportionally rebalance the employee's
 * active allocations so the stored percentages sum to exactly 100%.
 *
 * The maths lives here as a pure function so it can be unit tested without a
 * database. allocationPercentage maps to Prisma `Decimal(5,2)` — two decimal
 * places — so results are rounded to hundredths and reconciled with the
 * largest-remainder method to guarantee the total is exactly 100.00%.
 */

export const TARGET_TOTAL = 100;

export interface ScalableAllocation {
  id: string;
  allocationPercentage: number;
}

/** Sum of allocation percentages, rounded to 2 decimals. */
export function totalAllocation(allocations: ScalableAllocation[]): number {
  const sum = allocations.reduce((s, a) => s + a.allocationPercentage, 0);
  return Math.round(sum * 100) / 100;
}

/**
 * Proportionally rebalance allocations so they sum to exactly 100.00%.
 *
 * - Each allocation keeps its relative weight (100 + 100 -> 50 + 50;
 *   150 + 50 -> 75 + 25).
 * - If every allocation is 0 (or the list sums to 0), the target is split
 *   evenly so the employee isn't left at 0%.
 * - Returns a Map of allocation id -> new percentage. An empty input yields an
 *   empty Map.
 */
export function scaleAllocationsTo100(
  allocations: ScalableAllocation[]
): Map<string, number> {
  const result = new Map<string, number>();
  const n = allocations.length;
  if (n === 0) return result;

  const total = allocations.reduce((s, a) => s + a.allocationPercentage, 0);

  // Work in hundredths of a percent so Decimal(5,2) rounding is exact.
  // 100.00% == 10000 hundredths.
  const targetUnits = TARGET_TOTAL * 100;

  const exact = allocations.map((a) => {
    const weight = total > 0 ? a.allocationPercentage / total : 1 / n;
    return { id: a.id, units: weight * targetUnits };
  });

  const parts = exact.map((e) => ({
    id: e.id,
    base: Math.floor(e.units),
    frac: e.units - Math.floor(e.units),
  }));

  // Distribute leftover hundredths to the largest fractional parts so the
  // rounded values still sum to exactly the target.
  let remaining = targetUnits - parts.reduce((s, p) => s + p.base, 0);
  const byFracDesc = [...parts].sort((a, b) => b.frac - a.frac);
  for (let i = 0; i < byFracDesc.length && remaining > 0; i++) {
    byFracDesc[i].base += 1;
    remaining--;
  }

  for (const p of parts) {
    result.set(p.id, p.base / 100);
  }
  return result;
}

/** Validates the input to the scale server action. */
export const scaleEmployeeAllocationsSchema = z.object({
  employeeId: z.string().min(1, "employeeId is required"),
});

export type ScaleEmployeeAllocationsInput = z.infer<
  typeof scaleEmployeeAllocationsSchema
>;
