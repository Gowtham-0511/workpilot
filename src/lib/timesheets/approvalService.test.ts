import test from "node:test";
import assert from "node:assert/strict";
import { actOnTimesheetInTransaction } from "./approvalService";
import type { ApprovalDatabase } from "./approvalRepository";

type Mode = "ANY" | "ALL" | "SEQUENTIAL";
type Call = { name: string; args: { where?: Record<string, unknown>; data?: unknown } };
interface FixtureEntry {
  mode: Mode;
  approverIds: string[];
  requests: { approverId: string; status: "PENDING" | "APPROVED" }[];
}

const inList = (value: unknown): number =>
  value && typeof value === "object" && "in" in value && Array.isArray(value.in) ? value.in.length : 1;

/** Records every query and reports each targeted row as changed, minus `missing` rows. */
function fakeDatabase(entries: FixtureEntry[], missing: { requests?: number; entries?: number } = {}) {
  const calls: Call[] = [];
  const header = {
    id: "sheet", isActive: true, status: "SUBMITTED", employeeId: "employee",
    employee: { employeeReporting: [] },
    days: [{ entries: entries.map((entry, index) => ({
      id: `entry-${index}`, approvalStatus: "PENDING", project: {},
      approvalRoute: { approverIds: entry.approverIds, mode: entry.mode, countryCode: "IN", workflowName: "Test", version: 1 },
      approvals: entry.requests,
    })) }],
  };
  const record = <T>(name: string, result: (args: Call["args"]) => T) => async (args: Call["args"]) => {
    calls.push({ name, args });
    return result(args);
  };
  const database = {
    timesheetHeader: { findUniqueOrThrow: record("header.read", () => header), update: record("header.update", () => header) },
    approvalDelegation: { findMany: record("delegation.read", () => []) },
    timesheetApproval: {
      updateMany: record("approval.updateMany", args => ({ count: inList(args.where?.timesheetEntryId) - (missing.requests ?? 0) })),
      create: record("approval.create", () => ({})),
      createMany: record("approval.createMany", () => ({ count: 0 })),
      findMany: record("approval.read", () => []),
    },
    timesheetEntry: { updateMany: record("entry.updateMany", args => ({ count: inList(args.where?.id) - (missing.entries ?? 0) })) },
    auditLog: { create: record("audit.create", () => ({})) },
  };
  return { calls, database: database as unknown as ApprovalDatabase };
}

const anyEntry: FixtureEntry = { mode: "ANY", approverIds: ["pm", "dm"], requests: [{ approverId: "pm", status: "PENDING" }, { approverId: "dm", status: "PENDING" }] };
const headerStatus = (calls: Call[]) => calls.find(call => call.name === "header.update")?.args.data;
const created = (calls: Call[]) => calls.filter(call => call.name === "approval.createMany").flatMap(call => call.args.data as Record<string, unknown>[]);

test("query count does not grow with the number of entries", async () => {
  const one = fakeDatabase([anyEntry]);
  const many = fakeDatabase(Array.from({ length: 25 }, () => anyEntry));
  await actOnTimesheetInTransaction(one.database, "sheet", "pm", "APPROVE");
  await actOnTimesheetInTransaction(many.database, "sheet", "pm", "APPROVE", "ok");
  assert.equal(many.calls.length, one.calls.length);
  assert.equal(many.calls.filter(call => call.name === "header.read").length, 1);
  assert.deepEqual(headerStatus(many.calls), { status: "APPROVED" });
  assert.equal(created(many.calls).length, 25);
  assert.ok(created(many.calls).every(row => row.approverId === "pm" && row.status === "APPROVED" && row.comments === "ok"));
});

test("reject and return keep their distinct timesheet statuses", async () => {
  for (const [action, status] of [["REJECT", "REJECTED"], ["RETURN", "RETURNED"]] as const) {
    const { calls, database } = fakeDatabase([anyEntry]);
    await actOnTimesheetInTransaction(database, "sheet", "pm", action, "fix");
    assert.deepEqual(headerStatus(calls), { status });
    assert.equal(created(calls)[0].status, "REJECTED");
  }
});

test("approving a single entry leaves the timesheet partially approved", async () => {
  const { calls, database } = fakeDatabase([anyEntry, anyEntry]);
  await actOnTimesheetInTransaction(database, "sheet", "pm", "APPROVE", undefined, "entry-1");
  assert.deepEqual(headerStatus(calls), { status: "PARTIALLY_APPROVED" });
  assert.deepEqual(created(calls).map(row => row.timesheetEntryId), ["entry-1"]);
});

test("ALL routes complete only after every approver has approved", async () => {
  const first = fakeDatabase([{ mode: "ALL", approverIds: ["pm", "dm"], requests: [{ approverId: "pm", status: "PENDING" }, { approverId: "dm", status: "PENDING" }] }]);
  await actOnTimesheetInTransaction(first.database, "sheet", "pm", "APPROVE");
  assert.deepEqual(headerStatus(first.calls), { status: "PARTIALLY_APPROVED" });
  const last = fakeDatabase([{ mode: "ALL", approverIds: ["pm", "dm"], requests: [{ approverId: "pm", status: "APPROVED" }, { approverId: "dm", status: "PENDING" }] }]);
  await actOnTimesheetInTransaction(last.database, "sheet", "dm", "APPROVE");
  assert.deepEqual(headerStatus(last.calls), { status: "APPROVED" });
});

test("SEQUENTIAL routes hand over to the next approver, then complete", async () => {
  const first = fakeDatabase([{ mode: "SEQUENTIAL", approverIds: ["pm", "dm"], requests: [{ approverId: "pm", status: "PENDING" }] }]);
  await actOnTimesheetInTransaction(first.database, "sheet", "pm", "APPROVE");
  assert.deepEqual(created(first.calls), [{ timesheetEntryId: "entry-0", approverId: "dm", status: "PENDING" }]);
  assert.deepEqual(headerStatus(first.calls), { status: "PARTIALLY_APPROVED" });
  const last = fakeDatabase([{ mode: "SEQUENTIAL", approverIds: ["pm", "dm"], requests: [{ approverId: "pm", status: "APPROVED" }, { approverId: "dm", status: "PENDING" }] }]);
  await actOnTimesheetInTransaction(last.database, "sheet", "dm", "APPROVE");
  assert.deepEqual(created(last.calls), []);
  assert.deepEqual(headerStatus(last.calls), { status: "APPROVED" });
});

test("a concurrent decision on any entry aborts the whole action", async () => {
  await assert.rejects(actOnTimesheetInTransaction(fakeDatabase([anyEntry, anyEntry], { entries: 1 }).database, "sheet", "pm", "APPROVE"), /already processed this entry/);
  const all: FixtureEntry = { ...anyEntry, mode: "ALL" };
  await assert.rejects(actOnTimesheetInTransaction(fakeDatabase([all, all], { requests: 1 }).database, "sheet", "pm", "APPROVE"), /already processed this request/);
});
