import test from "node:test";
import assert from "node:assert/strict";
import { countryRulesSchema, workflowTemplates, routeSchema } from "./rules";
import { resolveWorkflowRoute } from "./routeResolver";
import { buildWhatIfInput, simulateRoute } from "./routeSimulation";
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

test("a Delivery Manager's own timesheet always routes to the Project Manager, whatever the country rule", () => {
  const rules = countryRulesSchema.parse([
    { countryCode: "IN", approver: "PARALLEL", levels: ["OFFSHORE_LEAD", "DELIVERY_MANAGER", "PROJECT_MANAGER"] },
    { countryCode: "*", approver: "SEQUENTIAL", levels: ["DELIVERY_MANAGER", "REPORTING_MANAGER"] },
  ]);
  const staffedProject = { ...project, offshoreLeadId: "offshore" };
  for (const country of ["IN", "US", "CA", "SG", "AE"]) {
    assert.deepEqual(resolveWorkflowRoute("dm", country, staffedProject, "reporter", rules), { approverIds: ["pm"], mode: "ANY" });
  }
  assert.deepEqual(resolveWorkflowRoute("employee", "IN", staffedProject, "reporter", rules), {
    approverIds: ["offshore", "dm", "pm"],
    mode: "ALL",
  });
  assert.deepEqual(resolveWorkflowRoute("dm", "IN", { ...staffedProject, projectManagerId: null }, "reporter", rules), {
    approverIds: ["reporter"],
    mode: "ANY",
  });
  assert.deepEqual(resolveWorkflowRoute("dm", "IN", { ...staffedProject, projectManagerId: "dm" }, "reporter", rules).approverIds, ["reporter"]);
  assert.throws(() => resolveWorkflowRoute("dm", "IN", { ...staffedProject, projectManagerId: null }, null, rules), /Project Manager or reporting manager/);

  const scenario = {
    role: "DELIVERY_MANAGER" as const,
    countryCode: "IN",
    hasOffshoreLead: true,
    hasOnsiteLead: true,
    hasProjectManager: true,
    hasDeliveryManager: true,
    hasReportingManager: true,
    rules,
  };
  const simulated = simulateRoute(buildWhatIfInput(scenario));
  assert.equal(simulated.status, "RESOLVED");
  assert.deepEqual(simulated.status === "RESOLVED" && simulated.route.approverIds, ["PROJECT_MANAGER"]);
  const noPm = simulateRoute(buildWhatIfInput({ ...scenario, hasProjectManager: false }));
  assert.deepEqual(noPm.status === "RESOLVED" && noPm.route.approverIds, ["REPORTING_MANAGER"]);
  assert.equal(simulateRoute(buildWhatIfInput({ ...scenario, hasProjectManager: false, hasReportingManager: false })).status, "BLOCKED");
});

test("a Project Manager's own timesheet always routes to their reporting manager, whatever the country rule", () => {
  const rules = countryRulesSchema.parse([
    { countryCode: "IN", approver: "PARALLEL", levels: ["OFFSHORE_LEAD", "DELIVERY_MANAGER", "PROJECT_MANAGER"] },
    { countryCode: "*", approver: "PROJECT_MANAGER" },
  ]);
  const staffedProject = { ...project, offshoreLeadId: "offshore" };
  for (const country of ["IN", "US", "CA", "SG", "AE"]) {
    assert.deepEqual(resolveWorkflowRoute("pm", country, staffedProject, "reporter", rules), { approverIds: ["reporter"], mode: "ANY" });
  }
  assert.deepEqual(resolveWorkflowRoute("pm", "IN", project, "reporter", rules), { approverIds: ["reporter"], mode: "ANY" });
  assert.throws(() => resolveWorkflowRoute("pm", "IN", staffedProject, null, rules), /reporting manager/);
  assert.throws(() => resolveWorkflowRoute("pm", "IN", staffedProject, "pm", rules), /reporting manager/);

  const scenario = {
    role: "PROJECT_MANAGER" as const,
    countryCode: "IN",
    hasOffshoreLead: false,
    hasOnsiteLead: false,
    hasProjectManager: true,
    hasDeliveryManager: true,
    hasReportingManager: true,
    rules,
  };
  const simulated = simulateRoute(buildWhatIfInput(scenario));
  assert.equal(simulated.status, "RESOLVED");
  assert.deepEqual(simulated.status === "RESOLVED" && simulated.route.approverIds, ["REPORTING_MANAGER"]);
  assert.equal(simulateRoute(buildWhatIfInput({ ...scenario, hasReportingManager: false })).status, "BLOCKED");
});
