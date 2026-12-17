/**
 * Who may approve a leave request: the employee's current reporting manager,
 * or anyone that manager has delegated approvals to. Nobody approves their own
 * leave. Employees with no active reporting manager fall back to TMG / Admin,
 * matching resolveReportingManagerId().
 */
export interface LeaveApprovalContext {
  employeeId: string;
  /** The employee's current reporting manager, if they have an active one. */
  currentManagerId: string | null;
}

export interface LeaveApprover {
  /** The signed-in user plus everyone who has delegated approvals to them. */
  actorIds: readonly string[];
  /** True when the signed-in user holds the TMG or Admin role. */
  isFallbackApprover: boolean;
}

export function canApproveLeave(leave: LeaveApprovalContext, approver: LeaveApprover): boolean {
  if (approver.actorIds.includes(leave.employeeId)) return false;
  if (leave.currentManagerId) return approver.actorIds.includes(leave.currentManagerId);
  return approver.isFallbackApprover;
}

export const fallbackLeaveApproverRoles = ["tmg", "admin"] as const;

export function isFallbackLeaveApprover(roleNames: readonly string[]): boolean {
  return roleNames.some((name) => (fallbackLeaveApproverRoles as readonly string[]).includes(name.trim().toLowerCase()));
}
