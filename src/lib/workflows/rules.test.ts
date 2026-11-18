import test from "node:test";
import assert from "node:assert/strict";
import { countryRulesSchema, resolveWorkflowRoute, workflowTemplates, routeSchema, simulateWorkflowRoute } from "./rules";
const project = { projectManagerId: "pm", deliveryManagerId: "dm" };
const rules = workflowTemplates[0].rules;
test("India allows either manager; every other country requires only Project Manager", () => {
  assert.deepEqual(resolveWorkflowRoute("employee", "IN", project, "reporter", rules), { approverIds: ["pm", "dm"], mode: "ANY" });
  for (const country of ["US", "CA", "SG", "AE"]) assert.deepEqual(resolveWorkflowRoute("employee", country, project, "reporter", rules), { approverIds: ["pm"], mode: "ANY" });
});
test("manager safeguards take priority over country conditions", () => {
  assert.deepEqual(resolveWorkflowRoute("pm", "IN", project, "reporter", rules), { approverIds: ["reporter"], mode: "ANY" });
  assert.deepEqual(resolveWorkflowRoute("dm", "US", project, "reporter", rules), { approverIds: ["pm"], mode: "ANY" });
  assert.throws(() => resolveWorkflowRoute("pm", "IN", project, "pm", rules));
  assert.throws(() => resolveWorkflowRoute("pm", "IN", project, null, rules));
});
test("both-manager rules require both, and missing required managers block submission", () => {
  const both = [{ countryCode: "*", approver: "BOTH_MANAGERS" as const }];
  assert.deepEqual(resolveWorkflowRoute("employee", "IN", project, "reporter", both), { approverIds: ["pm", "dm"], mode: "ALL" });
  assert.throws(() => resolveWorkflowRoute("employee", "US", { ...project, projectManagerId: null }, "reporter", rules));
});
test("rules require exactly one fallback and unique countries", () => {
  assert.equal(countryRulesSchema.safeParse([{ countryCode: "IN", approver: "PROJECT_MANAGER" }]).success, false);
  assert.equal(countryRulesSchema.safeParse([...rules, { countryCode: "in", approver: "PROJECT_MANAGER" }]).success, false);
  assert.equal(countryRulesSchema.safeParse([...rules, { countryCode: "*", approver: "PROJECT_MANAGER" }]).success, false);
});
test("snapshot preserves resolved approvers independently of later rule edits", () => {
  const snapshot = routeSchema.parse({ ...resolveWorkflowRoute("employee", "IN", project, "reporter", rules), countryCode: "IN", workflowName: "Country approvals", version: 1 });
  resolveWorkflowRoute("employee", "IN", { projectManagerId: "newPm", deliveryManagerId: "newDm" }, "reporter", workflowTemplates[1].rules);
  assert.deepEqual(snapshot.approverIds, ["pm", "dm"]);
  assert.equal(snapshot.version, 1);
});

test("ordered levels resolve named users and manager roles in country order", () => {
  const rules = countryRulesSchema.parse([
    { countryCode: "IN", approver: "SEQUENTIAL", levels: ["user:offshore", "user:onsite", "REPORTING_MANAGER", "DELIVERY_MANAGER", "PROJECT_MANAGER"] },
    { countryCode: "*", approver: "PROJECT_MANAGER" },
  ]);
  assert.deepEqual(resolveWorkflowRoute("employee", "IN", project, "reporter", rules), {
    approverIds: ["offshore", "onsite", "reporter", "dm", "pm"],
    mode: "SEQUENTIAL",
  });
  assert.throws(() => resolveWorkflowRoute("offshore", "IN", project, "reporter", rules), /self-approval/);
  assert.throws(() => resolveWorkflowRoute("employee", "IN", project, "pm", rules), /same person/);
  assert.throws(() => resolveWorkflowRoute("employee", "IN", project, null, rules), /level 3/);
  assert.deepEqual(resolveWorkflowRoute("employee", "US", project, "reporter", rules).approverIds, ["pm"]);
  assert.equal(countryRulesSchema.safeParse([{ countryCode: "*", approver: "SEQUENTIAL", levels: [] }]).success, false);
});

test("a shared workflow resolves the lead assignments of each project", () => {
  const rules = countryRulesSchema.parse([
    { countryCode: "*", approver: "SEQUENTIAL", levels: ["OFFSHORE_LEAD", "ONSITE_LEAD", "PROJECT_MANAGER"] },
  ]);
  const resolve = (offshoreLeadId: string | null, onsiteLeadId: string) =>
    resolveWorkflowRoute("employee", "IN", { ...project, offshoreLeadId, onsiteLeadId }, null, rules);
  assert.deepEqual(resolve("offshore-a", "onsite-a").approverIds, ["offshore-a", "onsite-a", "pm"]);
  assert.deepEqual(resolve("offshore-b", "onsite-b").approverIds, ["offshore-b", "onsite-b", "pm"]);
  assert.throws(() => resolve(null, "onsite-a"), /level 1/);
});

test("parallel country rules resolve all selected approvers", () => {
  const rules = countryRulesSchema.parse([
    { countryCode: "IN", approver: "PARALLEL", levels: ["OFFSHORE_LEAD", "DELIVERY_MANAGER", "user:lead"] },
    { countryCode: "*", approver: "PROJECT_MANAGER" },
  ]);
  const staffedProject = { ...project, offshoreLeadId: "offshore" };
  assert.deepEqual(resolveWorkflowRoute("employee", "IN", staffedProject, null, rules), {
    mode: "ALL",
    approverIds: ["offshore", "dm", "lead"],
  });
  assert.equal(resolveWorkflowRoute("employee", "US", staffedProject, null, rules).mode, "ANY");
  assert.throws(() => resolveWorkflowRoute("lead", "IN", staffedProject, null, rules), /self-approval/);
});

test("an India-specific override routes only the project's Delivery Manager directly to the Project Manager", () => {
  const rules = countryRulesSchema.parse([
    {
      countryCode: "IN",
      approver: "SEQUENTIAL",
      levels: ["OFFSHORE_LEAD", "DELIVERY_MANAGER", "PROJECT_MANAGER", "REPORTING_MANAGER"],
      deliveryManagerToProjectManager: true,
    },
    { countryCode: "*", approver: "SEQUENTIAL", levels: ["DELIVERY_MANAGER"] },
  ]);
  const staffedProject = { ...project, offshoreLeadId: "offshore" };
  assert.deepEqual(resolveWorkflowRoute("dm", "IN", staffedProject, "reporter", rules), {
    approverIds: ["pm"],
    mode: "ANY",
  });
  assert.deepEqual(resolveWorkflowRoute("employee", "IN", staffedProject, "reporter", rules), {
    approverIds: ["offshore", "dm", "pm", "reporter"],
    mode: "SEQUENTIAL",
  });
  assert.throws(() => resolveWorkflowRoute("dm", "US", staffedProject, "reporter", rules), /self-approval/);
  assert.throws(() => resolveWorkflowRoute("dm", "IN", { ...staffedProject, projectManagerId: "dm" }, "reporter", rules), /different Project Manager/);
  const scenario = {
    employeeRole: "DELIVERY_MANAGER" as const,
    employeeCountryCode: "IN",
    hasProjectManager: true,
    hasDeliveryManager: true,
    hasReportingManager: true,
    rules,
  };
  assert.deepEqual(simulateWorkflowRoute(scenario).requiredApprovers, ["Project Manager"]);
  assert.equal(simulateWorkflowRoute({ ...scenario, hasProjectManager: false }).status, "BLOCKED");
});
