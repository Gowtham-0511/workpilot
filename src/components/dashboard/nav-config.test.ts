import test from "node:test";
import assert from "node:assert/strict";
import { getNavGroupsForUser, NAV_CONFIG } from "./nav-config";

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

test("finance navigation places overview, clients, projects, task catalog, and allocations first", () => {
  const expectedTopFive = [
    "/dashboard/finance",
    "/dashboard/finance/clients",
    "/dashboard/finance/projects",
    "/dashboard/finance/tasks",
    "/dashboard/finance/allocations",
  ];

  const groups = getNavGroupsForUser(roles("Finance"), { hasApprovalDuties: false });
  const financeGroup = groups.find((group) => group.label === "Finance");
  assert.ok(financeGroup);
  assert.deepEqual(
    financeGroup.items.slice(0, 5).map((item) => item.href),
    expectedTopFive,
  );
  assert.equal(financeGroup.items[0]?.name, "Finance Overview");

  const portalItems = NAV_CONFIG.finance.navGroups[0]?.items ?? [];
  assert.deepEqual(
    portalItems.slice(0, 5).map((item) => item.href),
    expectedTopFive,
  );
});
