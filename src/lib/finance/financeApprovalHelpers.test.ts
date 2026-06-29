import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  computeTimesheetHeaderStatus,
  isFinanceRole,
  financeDecisionSchema,
  financeTimesheetFilterSchema,
  financeLeaveFilterSchema,
} from "./financeApprovalHelpers";
import { ApprovalStatus, TimesheetStatus } from "../../generated/prisma";

describe("computeTimesheetHeaderStatus", () => {
  it("returns APPROVED when every entry is approved", () => {
    const result = computeTimesheetHeaderStatus([
      ApprovalStatus.APPROVED,
      ApprovalStatus.APPROVED,
    ]);
    assert.equal(result, TimesheetStatus.APPROVED);
  });

  it("returns REJECTED when any entry is rejected and not all approved", () => {
    const result = computeTimesheetHeaderStatus([
      ApprovalStatus.APPROVED,
      ApprovalStatus.REJECTED,
    ]);
    assert.equal(result, TimesheetStatus.REJECTED);
  });

  it("returns PARTIALLY_APPROVED when some remain pending and none rejected", () => {
    const result = computeTimesheetHeaderStatus([
      ApprovalStatus.APPROVED,
      ApprovalStatus.PENDING,
    ]);
    assert.equal(result, TimesheetStatus.PARTIALLY_APPROVED);
  });

  it("returns PARTIALLY_APPROVED for an empty entry list", () => {
    assert.equal(
      computeTimesheetHeaderStatus([]),
      TimesheetStatus.PARTIALLY_APPROVED
    );
  });
});

describe("isFinanceRole", () => {
  it("is true when a finance role is present, case-insensitive", () => {
    assert.equal(isFinanceRole(["Employee", "Finance"]), true);
    assert.equal(isFinanceRole(["finance"]), true);
  });

  it("is false when no finance role is present", () => {
    assert.equal(isFinanceRole(["Employee", "Delivery Manager"]), false);
    assert.equal(isFinanceRole([]), false);
  });
});

describe("financeDecisionSchema", () => {
  it("accepts APPROVE without comments", () => {
    const parsed = financeDecisionSchema.parse({ action: "APPROVE" });
    assert.equal(parsed.action, "APPROVE");
  });

  it("requires comments when rejecting", () => {
    const result = financeDecisionSchema.safeParse({ action: "REJECT" });
    assert.equal(result.success, false);
  });

  it("accepts REJECT with comments", () => {
    const parsed = financeDecisionSchema.parse({
      action: "REJECT",
      comments: "Hours not billable.",
    });
    assert.equal(parsed.comments, "Hours not billable.");
  });
});

describe("filter schemas", () => {
  it("defaults page and pageSize for timesheets", () => {
    const parsed = financeTimesheetFilterSchema.parse({});
    assert.equal(parsed.page, 1);
    assert.equal(parsed.pageSize, 25);
  });

  it("coerces numeric query params for leaves", () => {
    const parsed = financeLeaveFilterSchema.parse({ page: "2", pageSize: "10" });
    assert.equal(parsed.page, 2);
    assert.equal(parsed.pageSize, 10);
  });

  it("rejects an unknown timesheet status", () => {
    const result = financeTimesheetFilterSchema.safeParse({ status: "BOGUS" });
    assert.equal(result.success, false);
  });
});
