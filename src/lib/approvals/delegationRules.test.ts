import assert from "node:assert/strict";
import test from "node:test";
import { delegationSchema, delegationWindow, rangesOverlap } from "./delegationRules";

const base = { delegatorId: "a", delegateeId: "b", fromDate: "2026-12-10", toDate: "2026-12-12" };

test("rejects a From Date after the To Date (DF_0019)", () => {
  const result = delegationSchema.safeParse({ ...base, fromDate: "2026-12-15" });
  assert.equal(result.success, false);
  assert.equal(result.error?.issues[0]?.message, "To Date must be on or after From Date");
});

test("accepts a single-day delegation", () => {
  assert.equal(delegationSchema.safeParse({ ...base, toDate: base.fromDate }).success, true);
});

test("rejects delegating to yourself and invalid dates", () => {
  assert.equal(delegationSchema.safeParse({ ...base, delegateeId: "a" }).success, false);
  assert.equal(delegationSchema.safeParse({ ...base, toDate: "" }).success, false);
  assert.equal(delegationSchema.safeParse({ ...base, toDate: "2026-13-01" }).success, false);
});

test("the stored window covers the whole last day", () => {
  const window = delegationWindow(base);
  assert.equal(window.fromDate.toISOString(), "2026-12-10T00:00:00.000Z");
  assert.equal(window.toDate.toISOString(), "2026-12-12T23:59:59.999Z");
});

test("overlap includes touching ranges", () => {
  const a = delegationWindow(base);
  assert.equal(rangesOverlap(a, delegationWindow({ fromDate: "2026-12-12", toDate: "2026-12-20" })), true);
  assert.equal(rangesOverlap(a, delegationWindow({ fromDate: "2026-12-13", toDate: "2026-12-20" })), false);
});
