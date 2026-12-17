import { prisma } from "../prisma";
import type { ApprovalRoute } from "../workflows/rules";
import type { ApprovalDatabase } from "./approvalRepository";
import { resolveSubmissionRoute } from "./approvalService";

type RouteOutcome = { route: ApprovalRoute } | { error: string };

function routeLabel(route: ApprovalRoute, names: Map<string, string>) {
  const separator = route.mode === "SEQUENTIAL" ? " → " : route.mode === "ALL" ? " AND " : " OR ";
  return route.approverIds.map((id) => names.get(id) ?? "Unassigned").join(separator);
}

/**
 * Uses the submission resolver; invalid configuration is shown instead of a guessed approver.
 *
 * Every project/day route is resolved concurrently and approver names are read
 * in one query, instead of one sequential resolution + lookup per project per day.
 */
export async function loadApprovalLabels(employeeId: string, projectIds: string[], dates: Date[], db: ApprovalDatabase = prisma) {
  const [employee, projects] = await Promise.all([
    db.user.findUniqueOrThrow({
      where: { id: employeeId },
      include: { country: true, employeeReporting: { where: { isActive: true }, orderBy: { effectiveFrom: "desc" }, take: 1, include: { manager: true } } },
    }),
    db.project.findMany({ where: { id: { in: projectIds } } }),
  ]);
  const reporting = employee.employeeReporting[0];
  const managerId = reporting?.manager.isActive ? reporting.managerId : null;

  const outcomes = await Promise.all(projects.map((project) => Promise.all(dates.map(async (date): Promise<RouteOutcome> => {
    try {
      const { route } = await resolveSubmissionRoute(db, employeeId, employee.country.code, managerId, project, date);
      return { route };
    } catch (error) {
      return { error: error instanceof Error ? error.message : "Unable to resolve approval workflow" };
    }
  }))));

  const approverIds = [...new Set(outcomes.flat().flatMap((outcome) => "route" in outcome ? outcome.route.approverIds : []))];
  const approvers = approverIds.length
    ? await db.user.findMany({ where: { id: { in: approverIds } }, select: { id: true, displayName: true } })
    : [];
  const names = new Map(approvers.map((user) => [user.id, user.displayName]));

  const labels = new Map<string, string>();
  projects.forEach((project, projectIndex) => {
    const descriptions = new Map<string, string[]>();
    dates.forEach((date, dateIndex) => {
      const outcome = outcomes[projectIndex][dateIndex];
      const label = "route" in outcome ? routeLabel(outcome.route, names) : outcome.error;
      descriptions.set(label, [...(descriptions.get(label) ?? []), date.toISOString().slice(0, 10)]);
    });
    labels.set(project.id, [...descriptions].map(([label, days]) => descriptions.size > 1 ? `${days.join(", ")}: ${label}` : label).join("; "));
  });
  return labels;
}
