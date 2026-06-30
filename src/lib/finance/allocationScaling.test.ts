import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  scaleAllocationsTo100,
  totalAllocation,
  scaleEmployeeAllocationsSchema,
  type ScalableAllocation,
} from "./allocationScaling";

const sumOf = (m: Map<string, number>) =>
  Math.round([...m.values()].reduce((s, v) => s + v, 0) * 100) / 100;

describe("totalAllocation", () => {
  it("sums percentages rounded to 2 decimals", () => {
    assert.equal(
      totalAllocation([
        { id: "a", allocationPercentage: 100 },
        { id: "b", allocationPercentage: 100 },
      ]),
      200
    );
  });

  it("returns 0 for an empty list", () => {
    assert.equal(totalAllocation([]), 0);
  });
});

describe("scaleAllocationsTo100", () => {
  it("splits two equal full allocations to 50/50", () => {
    const result = scaleAllocationsTo100([
      { id: "a", allocationPercentage: 100 },
      { id: "b", allocationPercentage: 100 },
    ]);
    assert.equal(result.get("a"), 50);
    assert.equal(result.get("b"), 50);
    assert.equal(sumOf(result), 100);
  });

  it("preserves relative weights (150 + 50 -> 75 + 25)", () => {
    const result = scaleAllocationsTo100([
      { id: "a", allocationPercentage: 150 },
      { id: "b", allocationPercentage: 50 },
    ]);
    assert.equal(result.get("a"), 75);
    assert.equal(result.get("b"), 25);
    assert.equal(sumOf(result), 100);
  });

  it("scales up an under-allocated employee to 100", () => {
    const result = scaleAllocationsTo100([
      { id: "a", allocationPercentage: 30 },
      { id: "b", allocationPercentage: 20 },
    ]);
    assert.equal(result.get("a"), 60);
    assert.equal(result.get("b"), 40);
    assert.equal(sumOf(result), 100);
  });

  it("always sums to exactly 100 even with repeating decimals (3 equal)", () => {
    const result = scaleAllocationsTo100([
      { id: "a", allocationPercentage: 100 },
      { id: "b", allocationPercentage: 100 },
      { id: "c", allocationPercentage: 100 },
    ]);
    // 33.33 + 33.33 + 33.34 = 100.00
    assert.equal(sumOf(result), 100);
    const values = [...result.values()].sort();
    assert.deepEqual(values, [33.33, 33.33, 33.34]);
  });

  it("splits evenly when every allocation is zero", () => {
    const result = scaleAllocationsTo100([
      { id: "a", allocationPercentage: 0 },
      { id: "b", allocationPercentage: 0 },
    ]);
    assert.equal(result.get("a"), 50);
    assert.equal(result.get("b"), 50);
    assert.equal(sumOf(result), 100);
  });

  it("keeps a single allocation at 100", () => {
    const result = scaleAllocationsTo100([
      { id: "a", allocationPercentage: 100 },
    ]);
    assert.equal(result.get("a"), 100);
  });

  it("returns an empty map for no allocations", () => {
    const result = scaleAllocationsTo100([] as ScalableAllocation[]);
    assert.equal(result.size, 0);
  });
});

describe("scaleEmployeeAllocationsSchema", () => {
  it("accepts a non-empty employeeId", () => {
    const parsed = scaleEmployeeAllocationsSchema.parse({ employeeId: "emp1" });
    assert.equal(parsed.employeeId, "emp1");
  });

  it("rejects an empty employeeId", () => {
    assert.throws(() => scaleEmployeeAllocationsSchema.parse({ employeeId: "" }));
  });
});
