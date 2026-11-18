import { prisma } from "../prisma";
import type { Prisma } from "../../generated/prisma";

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
