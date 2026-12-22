import { prisma } from "../prisma";
import type { Prisma } from "../../generated/prisma";
import type { EntryDecision } from "./approvalDecision";

export type ApprovalDatabase = Prisma.TransactionClient;
export function readApprovalCandidates(actorIds: string[], db: ApprovalDatabase = prisma) {
  return db.timesheetHeader.findMany({
    where: { isActive: true, status: { in: ["SUBMITTED", "PARTIALLY_APPROVED"] }, employeeId: { notIn: actorIds }, OR: [
      { days: { some: { isActive: true, entries: { some: { isActive: true, approvalStatus: "PENDING", approvals: { some: { approverId: { in: actorIds }, status: "PENDING", isActive: true } } } } } } },
      { employee: { employeeReporting: { some: { isActive: true, managerId: { in: actorIds } } } } },
      { days: { some: {
        isActive: true,
        entries: { some: {
          isActive: true, approvalStatus: "PENDING",
          project: { isActive: true, OR: [
            { projectManagerId: { in: actorIds } },
            { deliveryManagerId: { in: actorIds } },
          ] },
        } },
      } } },
    ] },
    include: approvalInclude, orderBy: { weekStart: "desc" },
  });
}
export const approvalInclude = {
  employee: { include: { country: true, designation: true, employeeReporting: { where: { isActive: true }, orderBy: { effectiveFrom: "desc" as const }, take: 1, include: { manager: { select: { isActive: true } } } } } },
  days: { where: { isActive: true }, include: { entries: { where: { isActive: true }, include: { project: true, projectActivity: true, approvals: { where: { isActive: true } } } } } },
} satisfies Prisma.TimesheetHeaderInclude;

export function readApprovalHeader(id: string, db: ApprovalDatabase = prisma) {
  return db.timesheetHeader.findUniqueOrThrow({ where: { id }, include: approvalInclude });
}

function groupEntryIds(decisions: readonly EntryDecision[], keyOf: (decision: EntryDecision) => string) {
  const groups = new Map<string, string[]>();
  for (const decision of decisions) groups.set(keyOf(decision), [...(groups.get(keyOf(decision)) ?? []), decision.entryId]);
  return groups;
}

/**
 * Saves entry decisions in batches, so the number of queries does not grow with
 * the number of entries: each query costs a full round trip to a remote database.
 */
export async function saveEntryDecisions(tx: ApprovalDatabase, decisions: readonly EntryDecision[], actorId: string, comments?: string) {
  const approvedAt = new Date();
  const settled = decisions.filter(decision => !decision.assignedApproverId);
  const assigned = decisions.filter(decision => decision.assignedApproverId);

  for (const [approverId, entryIds] of groupEntryIds(assigned, decision => decision.assignedApproverId!)) {
    const changed = await tx.timesheetApproval.updateMany({ where: { timesheetEntryId: { in: entryIds }, approverId, status: "PENDING", isActive: true }, data: { status: "APPROVED", comments, approvedAt } });
    if (changed.count < entryIds.length) throw new Error("Another manager already processed this request. Refresh and try again.");
  }
  if (settled.length) {
    await tx.timesheetApproval.updateMany({ where: { timesheetEntryId: { in: settled.map(decision => decision.entryId) }, status: "PENDING", isActive: true }, data: { isActive: false } });
  }
  const requests: Prisma.TimesheetApprovalCreateManyInput[] = [
    ...settled.map(({ entryId, status }) => ({ timesheetEntryId: entryId, approverId: actorId, status, comments, approvedAt })),
    ...assigned.flatMap(({ entryId, nextApproverId }) => nextApproverId ? [{ timesheetEntryId: entryId, approverId: nextApproverId, status: "PENDING" as const }] : []),
  ];
  if (requests.length) await tx.timesheetApproval.createMany({ data: requests });

  for (const [status, entryIds] of groupEntryIds(decisions, decision => decision.status)) {
    const updated = await tx.timesheetEntry.updateMany({ where: { id: { in: entryIds }, approvalStatus: "PENDING", isActive: true }, data: { approvalStatus: status as EntryDecision["status"] } });
    if (updated.count !== entryIds.length) throw new Error("Another manager already processed this entry. Refresh and try again.");
  }
}
