import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  assertNotSelfApproval,
  buildFallbackApproverIds,
  getApprovalErrorStatus,
  resolveNextApproverFromGraph,
  SELF_APPROVAL_MESSAGE,
  SelfApprovalError,
  type ApproverGraph,
} from "./routing";

describe("self-approval guard and hierarchical approver routing", () => {
  it("blocks self-approval with 403 and the expected message", () => {
    assert.throws(
      () => assertNotSelfApproval("user-1", "user-1"),
      (err: unknown) => {
        assert.ok(err instanceof SelfApprovalError);
        assert.equal(err.statusCode, 403);
        assert.equal(err.message, SELF_APPROVAL_MESSAGE);
        assert.equal(getApprovalErrorStatus(err), 403);
        return true;
      }
    );

    assert.doesNotThrow(() => assertNotSelfApproval("user-1", "manager-1"));
    assert.equal(getApprovalErrorStatus("You can't approve your own request"), 403);
    assert.equal(getApprovalErrorStatus("Forbidden"), 403);
    assert.equal(getApprovalErrorStatus("Unauthorized"), 401);
  });

  it("routes requests to reporting manager when candidate approver equals requester", () => {
    const graph: ApproverGraph = {
      activeUserIds: new Set(["emp-1", "mgr-1", "mgr-2", "admin-1"]),
      reportingManagerByEmployee: new Map([
        ["emp-1", "mgr-1"],
        ["mgr-1", "mgr-2"],
      ]),
      fallbackApproverIds: ["admin-1"],
    };

    const routed = resolveNextApproverFromGraph({
      requesterId: "emp-1",
      graph,
      candidateApproverIds: ["emp-1"],
    });

    assert.deepEqual(routed, { approverId: "mgr-1", source: "REPORTING_MANAGER" });
  });

  it("walks up to next-level manager when direct reporting manager is self or inactive", () => {
    const graph: ApproverGraph = {
      activeUserIds: new Set(["emp-1", "mgr-2", "admin-1"]),
      reportingManagerByEmployee: new Map([
        ["emp-1", "mgr-1-inactive"],
        ["mgr-1-inactive", "mgr-2"],
      ]),
      fallbackApproverIds: ["admin-1"],
    };

    const routed = resolveNextApproverFromGraph({
      requesterId: "emp-1",
      graph,
    });

    assert.deepEqual(routed, { approverId: "mgr-2", source: "NEXT_LEVEL_MANAGER" });
  });

  it("falls back to non-self Admin/HR when employee has no reporting manager or reporting chain loops", () => {
    const fallbackIds = buildFallbackApproverIds([
      { id: "hr-recruiter", roleNames: ["Employee"], departmentName: "Support - HR", designationName: "Junior Recruiter" },
      { id: "hr-mgr", roleNames: ["Employee"], departmentName: "Support - HR", designationName: "Senior Manager - HR" },
      { id: "admin-1", roleNames: ["Admin", "Employee"], departmentName: "Practices", designationName: "Associate" },
      { id: "admin-2", roleNames: ["Admin"], departmentName: "Practices", designationName: "Associate" },
    ]);

    assert.deepEqual(fallbackIds, ["admin-1", "admin-2", "hr-mgr", "hr-recruiter"]);

    const graph: ApproverGraph = {
      activeUserIds: new Set(["admin-1", "admin-2", "hr-mgr", "hr-recruiter", "orphan-1"]),
      reportingManagerByEmployee: new Map([
        ["admin-1", "admin-1"], // corrupt self-reporting
      ]),
      fallbackApproverIds: fallbackIds,
    };

    // Orphan employee routes to first Admin
    assert.deepEqual(
      resolveNextApproverFromGraph({ requesterId: "orphan-1", graph }),
      { approverId: "admin-1", source: "ADMIN_HR_FALLBACK" }
    );

    // Admin with corrupt self-reporting skips themselves and routes to next Admin/HR
    assert.deepEqual(
      resolveNextApproverFromGraph({ requesterId: "admin-1", graph }),
      { approverId: "admin-2", source: "ADMIN_HR_FALLBACK" }
    );
  });

  it("never assigns requester themselves as approver even if only Admin in fallback list is requester", () => {
    const graph: ApproverGraph = {
      activeUserIds: new Set(["only-admin", "hr-mgr"]),
      reportingManagerByEmployee: new Map(),
      fallbackApproverIds: ["only-admin", "hr-mgr"],
    };

    assert.deepEqual(
      resolveNextApproverFromGraph({ requesterId: "only-admin", graph }),
      { approverId: "hr-mgr", source: "ADMIN_HR_FALLBACK" }
    );
  });
});
