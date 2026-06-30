import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  distributeDailyHours,
  pickDefaultActivity,
  type ActivityChoice,
} from "./timesheetPlanning";

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

describe("distributeDailyHours", () => {
  it("returns an empty array for no projects", () => {
    assert.deepEqual(distributeDailyHours(8, []), []);
  });

  it("gives a single project the full working day", () => {
    assert.deepEqual(distributeDailyHours(8, [100]), [8]);
    assert.deepEqual(distributeDailyHours(7.5, [42]), [7.5]);
  });

  it("splits two equal allocations evenly", () => {
    assert.deepEqual(distributeDailyHours(8, [50, 50]), [4, 4]);
  });

  it("splits a 60/40 allocation and still totals the working day", () => {
    const result = distributeDailyHours(8, [60, 40]);
    assert.deepEqual(result, [5, 3]);
    assert.equal(sum(result), 8);
  });

  it("absorbs rounding drift so three-way splits total exactly", () => {
    const result = distributeDailyHours(8, [33.34, 33.33, 33.33]);
    assert.equal(sum(result), 8);
    // Each share rounds to 2.5; the 0.5 drift lands on the largest entry.
    assert.deepEqual(result, [3, 2.5, 2.5]);
  });

  it("treats missing/zero weights as equal instead of dropping a project", () => {
    const result = distributeDailyHours(8, [0, 0]);
    assert.deepEqual(result, [4, 4]);
    assert.equal(sum(result), 8);
  });

  it("always totals the working day for fractional policies", () => {
    const result = distributeDailyHours(7.5, [50, 50]);
    assert.equal(sum(result), 7.5);
  });

  it("rounds every share to the nearest half hour", () => {
    const result = distributeDailyHours(8, [70, 20, 10]);
    for (const h of result) {
      assert.equal(h * 2, Math.round(h * 2), `${h} is not a half-hour step`);
    }
    assert.equal(sum(result), 8);
  });
});

describe("pickDefaultActivity", () => {
  const act = (name: string): ActivityChoice => ({ id: name, name });

  it("returns null when there are no activities", () => {
    assert.equal(pickDefaultActivity([]), null);
  });

  it("prefers a delivery-oriented activity by keyword", () => {
    const chosen = pickDefaultActivity([act("Testing"), act("Development")]);
    assert.equal(chosen?.name, "Development");
  });

  it("falls back to the first activity when no keyword matches", () => {
    const chosen = pickDefaultActivity([act("Client Meeting"), act("Review")]);
    assert.equal(chosen?.name, "Client Meeting");
  });
});
