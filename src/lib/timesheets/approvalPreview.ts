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

  // Resolve every (project, day) route concurrently (the resolver shares its lookups),
  // then load every approver name in one query.
  const resolutions = await Promise.all(projects.flatMap(project => dates.map(async date => {
    try {
      const { route } = await resolve(project, date);
      return { projectId: project.id, date, route, error: null };
    } catch (error) {
      return { projectId: project.id, date, route: null, error: error instanceof Error ? error.message : "Unable to resolve approval workflow" };
    }
  })));
  const approverIds = [...new Set(resolutions.flatMap(resolution => resolution.route?.approverIds ?? []))];
  const approvers = approverIds.length === 0 ? [] : await db.user.findMany({ where: { id: { in: approverIds } }, select: { id: true, displayName: true } });
  const names = new Map(approvers.map(user => [user.id, user.displayName]));

  const labels = new Map<string, string>();
  for (const project of projects) {
    const descriptions = new Map<string, string[]>();
    for (const resolution of resolutions.filter(item => item.projectId === project.id)) {
      const label = resolution.route
        ? resolution.route.approverIds.map(id => names.get(id) ?? "Unassigned").join(resolution.route.mode === "SEQUENTIAL" ? " → " : resolution.route.mode === "ALL" ? " AND " : " OR ")
        : resolution.error ?? "Unable to resolve approval workflow";
      descriptions.set(label, [...(descriptions.get(label) ?? []), resolution.date.toISOString().slice(0, 10)]);
    }
    labels.set(project.id, [...descriptions].map(([label, days]) => descriptions.size > 1 ? `${days.join(", ")}: ${label}` : label).join("; "));
  }
  return labels;
}
