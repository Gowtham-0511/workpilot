import { Prisma, LeaveStatus } from "../../generated/prisma";
import { prisma } from "../prisma";
import { canApproveLeave, isFallbackLeaveApprover, type LeaveApprover } from "./approvalRules";

type Database = Prisma.TransactionClient | typeof prisma;

/** The employee's latest active reporting line, used to find the current manager. */
const currentReporting = {
  where: { isActive: true, manager: { isActive: true } },
  orderBy: { effectiveFrom: "desc" as const },
  take: 1,
  select: { managerId: true },
} satisfies Prisma.User$employeeReportingArgs;

function currentManagerId(employee: { employeeReporting: { managerId: string }[] }) {
  return employee.employeeReporting[0]?.managerId ?? null;
}

/** Pending leave requests the approver may act on, oldest first. */
export async function readPendingLeavesForApprover(approver: LeaveApprover, db: Database = prisma) {
  const actorIds = [...approver.actorIds];
  const candidates = await db.leaveRequest.findMany({
    where: {
      status: LeaveStatus.PENDING,
      isActive: true,
      employeeId: { notIn: actorIds },
      employee: approver.isFallbackApprover
        ? { OR: [
            { employeeReporting: { some: { isActive: true, managerId: { in: actorIds } } } },
            { employeeReporting: { none: { isActive: true, manager: { isActive: true } } } },
          ] }
        : { employeeReporting: { some: { isActive: true, managerId: { in: actorIds } } } },
    },
    include: {
      employee: { include: { designation: true, employeeReporting: currentReporting } },
      leaveType: true,
    },
    orderBy: { createdAt: "asc" },
  });
  // An employee can have several active lines; only the latest one decides.
  return candidates.filter((leave) =>
    canApproveLeave({ employeeId: leave.employeeId, currentManagerId: currentManagerId(leave.employee) }, approver),
  );
}

/**
 * Approves or rejects one pending leave after checking the approver's authority,
 * and records the decision in the audit log.
 */
export async function decideLeave(
  db: Prisma.TransactionClient,
  input: { leaveId: string; actorId: string; approver: LeaveApprover; action: "APPROVE" | "REJECT"; comments?: string },
) {
  const leave = await db.leaveRequest.findUnique({
    where: { id: input.leaveId },
    select: {
      id: true,
      employeeId: true,
      status: true,
      isActive: true,
      employee: { select: { employeeReporting: currentReporting } },
    },
  });
  if (!leave || !leave.isActive) throw new Error("Leave request not found");
  if (leave.status !== LeaveStatus.PENDING) throw new Error("This leave request has already been decided");
  if (!canApproveLeave({ employeeId: leave.employeeId, currentManagerId: currentManagerId(leave.employee) }, input.approver)) {
    throw new Error("Forbidden: only the employee's reporting manager can decide this leave request");
  }

  const status = input.action === "APPROVE" ? LeaveStatus.APPROVED : LeaveStatus.REJECTED;
  await db.leaveRequest.update({ where: { id: leave.id }, data: { status, approvedById: input.actorId } });
  await db.auditLog.create({
    data: {
      userId: input.actorId,
      entity: "Leave",
      entityId: leave.id,
      action: input.action,
      oldValue: { status: leave.status },
      newValue: { status, comment: input.comments ?? null },
    },
  });
}

/** The signed-in user's leave authority: themselves, active delegators, and TMG/Admin fallback. */
export async function resolveLeaveApprover(userId: string, now: Date = new Date(), db: Database = prisma): Promise<LeaveApprover> {
  const [delegations, roles] = await Promise.all([
    db.approvalDelegation.findMany({
      where: { delegateeId: userId, isActive: true, fromDate: { lte: now }, toDate: { gte: now } },
      select: { delegatorId: true },
    }),
    db.userRole.findMany({
      where: { userId, isActive: true, role: { isActive: true } },
      select: { role: { select: { name: true } } },
    }),
  ]);
  return {
    actorIds: [userId, ...delegations.map((delegation) => delegation.delegatorId)],
    isFallbackApprover: isFallbackLeaveApprover(roles.map((userRole) => userRole.role.name)),
  };
}
