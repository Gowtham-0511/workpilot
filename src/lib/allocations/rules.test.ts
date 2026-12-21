import assert from "node:assert/strict";
import test from "node:test";
import { allocationCapacityIssue } from "./rules";

test("total allocation across projects cannot pass 100% (DF_0023)", () => {
  assert.equal(allocationCapacityIssue(0, 100), null);
  assert.equal(allocationCapacityIssue(50, 50), null);
  assert.match(allocationCapacityIssue(50, 60) ?? "", /at most 50% is free/);
  assert.match(allocationCapacityIssue(100, 10) ?? "", /no free capacity/);
  assert.equal(allocationCapacityIssue(33.33, 66.67), null);
});
