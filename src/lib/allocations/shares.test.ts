import assert from "node:assert/strict";
import test from "node:test";
import { roundSharesToWhole } from "./shares";

test("rounded shares add up to 100, not 101 (DF_0024)", () => {
  const shares = [200, 200, 200, 100].map((value) => (value / 700) * 100);
  const rounded = roundSharesToWhole(shares);
  assert.equal(rounded.reduce((a, b) => a + b, 0), 100);
  assert.deepEqual(rounded, [29, 29, 28, 14]);
});

test("whole numbers stay as they are, and under-allocation keeps its total", () => {
  assert.deepEqual(roundSharesToWhole([50, 50]), [50, 50]);
  assert.deepEqual(roundSharesToWhole([33.4, 33.3]), [34, 33]);
  assert.deepEqual(roundSharesToWhole([]), []);
});
