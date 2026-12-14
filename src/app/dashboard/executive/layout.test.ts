import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { test } from "node:test";
import type { ActionPrincipal } from "../../../lib/auth/actionPolicy";

// The layout's session, database and UI dependencies are replaced before it loads,
// so the real access decision runs without a sign-in or a database.
const load = createRequire(__filename);
let currentUser: ActionPrincipal | null = null;

function replaceModule(id: string, exports: unknown) {
  const filename = load.resolve(id);
  load.cache[filename] = { id: filename, filename, loaded: true, exports } as NodeJS.Module;
}

replaceModule("../../../lib/auth.ts", { getCurrentUser: async () => currentUser });
replaceModule("../../../lib/timesheets/approvalService.ts", { hasTimesheetApprovalDuties: async () => false });
replaceModule("../../../components/dashboard/dashboard-shell.tsx", { __esModule: true, default: () => null });
replaceModule("next/navigation", {
  redirect: (url: string) => { throw new Error(`redirect:${url}`); },
});

const { default: ExecutiveLayout } = load("./layout.tsx") as typeof import("./layout");

function openAs(title: string, role = "Employee", level = 0) {
  currentUser = {
    id: "user-1", isActive: true, status: "ACTIVE",
    designation: { level, name: title, isActive: true },
    userRoles: [{ isActive: true, role: { name: role, isActive: true } }],
  };
  return ExecutiveLayout({ children: "executive page" });
}

test("the executive pages send a signed-out visitor to session expired", async () => {
  currentUser = null;
  await assert.rejects(ExecutiveLayout({ children: null }), /^Error: redirect:\/session-expired$/);
});

test("the executive pages turn away an ordinary employee whose level was never set", async () => {
  await assert.rejects(openAs("Software Engineer"), /^Error: redirect:\/dashboard$/);
});

test("the executive pages open for leadership titles and privileged roles", async () => {
  for (const [title, role] of [
    ["CEO", "Employee"], ["VP - Delivery and Customer Success", "Employee"], ["Practice Head", "Employee"],
    ["Engineer", "Admin"], ["Engineer", "Finance"], ["Engineer", "Finance Specialist"], ["Engineer", "Delivery Manager"],
  ]) {
    const page = await openAs(title, role, 9);
    assert.equal(page.props.children, "executive page", `${title} / ${role}`);
  }
});
