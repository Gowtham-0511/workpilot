import { prisma } from "../prisma";
import type { ApprovalDatabase } from "./approvalRepository";
import { createRouteResolver } from "./approvalService";

/** Uses the submission resolver; invalid configuration is shown instead of a guessed approver. */
export async function loadApprovalLabels(employeeId: string, projectIds: string[], dates: Date[], db: ApprovalDatabase = prisma) {
  const employee = await db.user.findUniqueOrThrow({
    where: { id: employeeId },
    include: { country: true, employeeReporting: { where: { isActive: true }, orderBy: { effectiveFrom: "desc" }, take: 1, include: { manager: true } } },
  });
  const reporting = employee.employeeReporting[0];
  const managerId = reporting?.manager.isActive ? reporting.managerId : null;
  const projects = await db.project.findMany({ where: { id: { in: projectIds } } });
  const resolve = createRouteResolver(db, employeeId, employee.country.code, managerId);
  const names = new Map<string, string>();
  const labels = new Map<string, string>();
  for (const project of projects) {
    const descriptions = new Map<string, string[]>();
    for (const date of dates) {
      try {
        const { route } = await resolve(project, date);
        const missing = route.approverIds.filter(id => !names.has(id));
        if (missing.length) {
          const users = await db.user.findMany({ where: { id: { in: missing } }, select: { id: true, displayName: true } });
          for (const user of users) names.set(user.id, user.displayName);
        }
        const label = route.approverIds.map(id => names.get(id) ?? "Unassigned").join(route.mode === "SEQUENTIAL" ? " → " : route.mode === "ALL" ? " AND " : " OR ");
        descriptions.set(label, [...(descriptions.get(label) ?? []), date.toISOString().slice(0, 10)]);
      } catch (error) {
        const label = error instanceof Error ? error.message : "Unable to resolve approval workflow";
        descriptions.set(label, [...(descriptions.get(label) ?? []), date.toISOString().slice(0, 10)]);
      }
    }
    labels.set(project.id, [...descriptions].map(([label, days]) => descriptions.size > 1 ? `${days.join(", ")}: ${label}` : label).join("; "));
  }
  return labels;
}
