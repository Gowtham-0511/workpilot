import assert from "node:assert/strict";
import { test } from "node:test";
import { authorizeActionPrincipal, canAccessAction, type ActionPrincipal, type ActionCapability } from "./actionPolicy";

function principal(role = "Employee"): ActionPrincipal {
  return {
    id: "employee-1", isActive: true, status: "ACTIVE",
    designation: { level: 9, name: "Engineer", isActive: true },
    userRoles: [{ isActive: true, role: { name: role, isActive: true } }],
  };
}

test("the authorization gate rejects anonymous and forbidden calls and returns the session principal", () => {
  assert.throws(() => authorizeActionPrincipal(null, "admin"), /^Error: Unauthorized$/);
  assert.throws(() => authorizeActionPrincipal(principal(), "finance"), /^Error: Forbidden$/);
  const admin = principal("Admin");
  assert.equal(authorizeActionPrincipal(admin, "admin"), admin);
});

test("employees cannot invoke administrative, financial, approval or executive actions", () => {
  assert.equal(canAccessAction(principal(), "employee"), true);
  for (const capability of ["admin", "finance", "approvals", "executive"] as const) {
    assert.equal(canAccessAction(principal(), capability), false);
  }
});

test("inactive accounts and inactive role assignments cannot access any capability", () => {
  const cases = [
    { ...principal("Admin"), isActive: false },
    { ...principal("Admin"), status: "INACTIVE" },
    { ...principal("Admin"), status: "TERMINATED" },
    { ...principal("Admin"), userRoles: [] },
    { ...principal("Admin"), userRoles: [{ isActive: false, role: { name: "Admin", isActive: true } }] },
    { ...principal("Admin"), userRoles: [{ isActive: true, role: { name: "Admin", isActive: false } }] },
  ];
  const capabilities: ActionCapability[] = ["employee", "admin", "finance", "approvals", "executive"];
  for (const user of cases) for (const capability of capabilities) {
    assert.equal(canAccessAction(user, capability), false);
  }
});

test("finance and approver capabilities remain separate and support existing aliases", () => {
  for (const role of ["Finance", "finance_specialist", "Finance Specialist"]) {
    assert.equal(canAccessAction(principal(role), "finance"), true);
    assert.equal(canAccessAction(principal(role), "admin"), false);
    assert.equal(canAccessAction(principal(role), "approvals"), false);
  }
  for (const role of ["Approver", "Delivery Manager", "delivery-manager", "delivery_manager", "TMG"]) {
    assert.equal(canAccessAction(principal(role), "approvals"), true);
    assert.equal(canAccessAction(principal(role), "finance"), false);
    assert.equal(canAccessAction(principal(role), "admin"), false);
  }
});

test("executive designation access requires an active designation and active role", () => {
  const user = { ...principal(), designation: { level: 2, name: "Director", isActive: true } };
  assert.equal(canAccessAction(user, "executive"), true);
  assert.equal(canAccessAction({ ...user, designation: { ...user.designation, isActive: false } }, "executive"), false);
  assert.equal(canAccessAction({ ...user, userRoles: [] }, "executive"), false);
});

test("an ordinary employee whose designation level was never set cannot access executive", () => {
  const user = { ...principal(), designation: { level: 0, name: "Software Engineer", isActive: true } };
  assert.equal(canAccessAction(user, "executive"), false);
});

test("leadership titles can access executive even when the designation level was never set", () => {
  const titled = (name: string) => ({ ...principal(), designation: { level: 0, name, isActive: true } });
  for (const title of [
    "CEO", "Co-Founder & CEO International", "COO", "CTO", "CFO", "Chief Technology officer",
    "VP - Global Operations & Controller", "Vice President - Practices", "Director - Marketing", "Practice Head",
  ]) {
    assert.equal(canAccessAction(titled(title), "executive"), true, title);
  }
  for (const title of ["Account Executive", "Senior Executive - Finance", "Scoop Coordinator", "MVP Engineer"]) {
    assert.equal(canAccessAction(titled(title), "executive"), false, title);
  }
});

test("a designation level counts for executive access only from 1 to 3", () => {
  const levels = [-1, 0, 1, 2, 3, 4];
  const allowed = levels.filter((level) =>
    canAccessAction({ ...principal(), designation: { level, name: "Engineer", isActive: true } }, "executive"));
  assert.deepEqual(allowed, [1, 2, 3]);
});

test("finance and delivery manager roles can access executive regardless of title", () => {
  for (const role of ["Finance", "Finance Specialist", "Delivery Manager", "delivery_manager"]) {
    assert.equal(canAccessAction(principal(role), "executive"), true, role);
  }
  assert.equal(canAccessAction(principal("Approver"), "executive"), false);
});

test("administrators can access every built-in action capability", () => {
  for (const capability of ["employee", "admin", "finance", "approvals", "executive"] as const) {
    assert.equal(canAccessAction(principal("Admin"), capability), true);
  }
});
