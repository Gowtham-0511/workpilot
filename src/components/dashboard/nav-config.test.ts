import test from "node:test";
import assert from "node:assert/strict";
import { getNavGroupsForUser } from "./nav-config";

const roles = (...names: string[]) => names.map((name) => ({ role: { name } }));
const approvalLinks = (groups: ReturnType<typeof getNavGroupsForUser>) =>
  groups.flatMap((group) => group.items).filter((item) => item.href === "/dashboard/approvals");

test("plain employees without approval duties do not see Pending Approvals", () => {
  const groups = getNavGroupsForUser(roles("Employee"), { hasApprovalDuties: false });
  assert.equal(approvalLinks(groups).length, 0);
  assert.equal(groups.some((group) => group.label === "Approvals"), false);
});

test("employees who approve through relationships or delegation see Pending Approvals", () => {
  const groups = getNavGroupsForUser(roles("Employee"), { hasApprovalDuties: true });
  assert.equal(approvalLinks(groups).length, 1);
  assert.equal(groups.find((group) => group.label === "Approvals")?.items.length, 1);
});

test("approver roles get the full approvals group exactly once", () => {
  for (const role of ["Delivery Manager", "delivery_manager", "TMG", "Approver"]) {
    const groups = getNavGroupsForUser(roles("Employee", role), { hasApprovalDuties: true });
    assert.equal(approvalLinks(groups).length, 1, role);
    assert.ok(groups.some((group) => group.label === "Approvals & Delivery"), role);
  }
});

test("admins keep their existing navigation without the standalone approvals link", () => {
  const groups = getNavGroupsForUser(roles("Admin"), { hasApprovalDuties: true });
  assert.equal(approvalLinks(groups).length, 0);
});
