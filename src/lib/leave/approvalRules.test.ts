import assert from "node:assert/strict";
import test from "node:test";
import { canApproveLeave, isFallbackLeaveApprover } from "./approvalRules";

const manager = { actorIds: ["manager"], isFallbackApprover: false };

test("the employee's current reporting manager can decide their leave", () => {
  assert.equal(canApproveLeave({ employeeId: "employee", currentManagerId: "manager" }, manager), true);
});

test("an approver who is not the employee's reporting manager cannot", () => {
  assert.equal(canApproveLeave({ employeeId: "employee", currentManagerId: "someone-else" }, manager), false);
});

test("nobody approves their own leave, not even TMG or Admin", () => {
  const admin = { actorIds: ["admin"], isFallbackApprover: true };
  assert.equal(canApproveLeave({ employeeId: "admin", currentManagerId: null }, admin), false);
  assert.equal(canApproveLeave({ employeeId: "admin", currentManagerId: "admin" }, admin), false);
});

test("TMG or Admin does not see leave of employees who have a reporting manager", () => {
  const tmg = { actorIds: ["tmg"], isFallbackApprover: true };
  assert.equal(canApproveLeave({ employeeId: "employee", currentManagerId: "manager" }, tmg), false);
});

test("employees without a reporting manager fall back to TMG or Admin only", () => {
  const orphan = { employeeId: "employee", currentManagerId: null };
  assert.equal(canApproveLeave(orphan, { actorIds: ["tmg"], isFallbackApprover: true }), true);
  assert.equal(canApproveLeave(orphan, manager), false);
});

test("a delegate acts for the manager who delegated to them", () => {
  const delegate = { actorIds: ["delegate", "manager"], isFallbackApprover: false };
  assert.equal(canApproveLeave({ employeeId: "employee", currentManagerId: "manager" }, delegate), true);
});

test("fallback roles are matched by name regardless of case and spacing", () => {
  assert.equal(isFallbackLeaveApprover(["Employee", " TMG "]), true);
  assert.equal(isFallbackLeaveApprover(["admin"]), true);
  assert.equal(isFallbackLeaveApprover(["Delivery Manager", "Vice President"]), false);
});
