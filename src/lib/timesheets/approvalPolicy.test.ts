import test from "node:test";
import assert from "node:assert/strict";
import { resolveEntryApprovers } from "./approvalPolicy";

const project = { projectManagerId: "pm", deliveryManagerId: "dm", isActive: true };
test("either project leader may approve team member entries", () => {
  assert.deepEqual(resolveEntryApprovers("employee", project, "reporter"), ["pm", "dm"]);
});
test("delivery manager entries go to the project manager alone", () => {
  assert.deepEqual(resolveEntryApprovers("dm", project, "reporter"), ["pm"]);
});
test("project manager entries go only to their reporting manager", () => {
  assert.deepEqual(resolveEntryApprovers("pm", project, "reporter"), ["reporter"]);
});
test("same-person leadership and invalid reporting never allow self approval", () => {
  assert.deepEqual(resolveEntryApprovers("pm", { ...project, deliveryManagerId: "pm" }, "reporter"), ["reporter"]);
  assert.deepEqual(resolveEntryApprovers("pm", project, "pm"), []);
  assert.deepEqual(resolveEntryApprovers("pm", project, null), []);
});
test("bench and legacy projects fall back to reporting manager", () => {
  assert.deepEqual(resolveEntryApprovers("employee", null, "reporter"), ["reporter"]);
  assert.deepEqual(resolveEntryApprovers("dm", { ...project, projectManagerId: null }, "reporter"), ["reporter"]);
});
test("multi-project weeks resolve authority separately for each entry", () => {
  assert.deepEqual(resolveEntryApprovers("employee", project, "reporter"), ["pm", "dm"]);
  assert.deepEqual(resolveEntryApprovers("employee", { ...project, projectManagerId: "otherPm", deliveryManagerId: "otherDm" }, "reporter"), ["otherPm", "otherDm"]);
});
