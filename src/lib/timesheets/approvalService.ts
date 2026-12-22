import { routeSchema, countryRulesSchema, type ApprovalRoute } from "../workflows/rules";
import { resolveWorkflowRoute } from "../workflows/routeResolver";
import { prisma } from "../prisma";
import { getCurrentUser } from "../auth";
import { canAccessAction } from "../auth/actionPolicy";
import { assertNotSelfApproval, resolveNextApproverId } from "../approvals/routing";
import { resolveEntryApprovers } from "./approvalPolicy";
import { decideEntry, resolveTimesheetStatus, type ApprovalAction } from "./approvalDecision";
import { readApprovalCandidates, readApprovalHeader, saveEntryDecisions, type ApprovalDatabase } from "./approvalRepository";

type ApprovalPrincipal = NonNullable<Awaited<ReturnType<typeof getCurrentUser>>>;

/**
 * Whether the user currently has timesheet approval duties: an approver role, or a
 * relationship that routes approvals to them (a project they lead, a direct report,
 * an assigned pending request, or an active delegation from another approver).
 * This is the single source of truth for both the server gate and the sidebar.
 */
export async function hasTimesheetApprovalDuties(user: ApprovalPrincipal, now: Date = new Date()): Promise<boolean> {
  if (canAccessAction(user, "approvals")) return true;
  const [project, reporting, request, delegation] = await Promise.all([
    prisma.project.findFirst({ where: { isActive: true, OR: [{ projectManagerId: user.id }, { deliveryManagerId: user.id }] }, select: { id: true } }),
    prisma.employeeReporting.findFirst({ where: { managerId: user.id, isActive: true }, select: { id: true } }),
    prisma.timesheetApproval.findFirst({ where: { approverId: user.id, isActive: true, status: "PENDING", entry: { isActive: true, approvalStatus: "PENDING", day: { timesheet: { isActive: true, status: { in: ["SUBMITTED", "PARTIALLY_APPROVED"] } } } } }, select: { id: true } }),
    prisma.approvalDelegation.findFirst({ where: { delegateeId: user.id, isActive: true, fromDate: { lte: now }, toDate: { gte: now } }, select: { id: true } }),
  ]);
  return Boolean(project || reporting || request || delegation);
}

export async function requireTimesheetApprovalAccess() {
  const user = await getCurrentUser();
  if (!user) throw new Error("Unauthorized");
  if (!(await hasTimesheetApprovalDuties(user))) throw new Error("Forbidden");
  return user;
}

type Header = Awaited<ReturnType<typeof readApprovalHeader>>;
function eligibleEntryIds(header: Header, actorIds: string[]) {
  if (actorIds.includes(header.employeeId)) return new Set<string>();
  const reporting = header.employee.employeeReporting[0];
  const managerId = reporting?.manager.isActive ? reporting.managerId : null;
  return new Set(header.days.flatMap(day => day.entries.filter(entry => {
    if (entry.approvalStatus !== "PENDING") return false;
    if (entry.approvalRoute) {
      const route = routeSchema.parse(entry.approvalRoute);
      return route.approverIds.some(id => actorIds.includes(id) && entry.approvals.some(request => request.approverId === id && request.status === "PENDING"));
    }
    return resolveEntryApprovers(header.employeeId, entry.project, managerId).some(id => actorIds.includes(id));
  }).map(entry => entry.id)));

}

export async function loadPendingTimesheets(actorId: string, projectId?: string, employeeId?: string, delegators: string[] = []) {
  const ids = [actorId, ...delegators];
  const candidates = await readApprovalCandidates(ids);
  return candidates.filter(header => !employeeId || header.employeeId === employeeId).map(header => {
    const allowed = eligibleEntryIds(header, ids);
    return { ...header, days: header.days.map(day => ({ ...day, entries: day.entries.filter(entry => allowed.has(entry.id) && (!projectId || entry.projectId === projectId)) })).filter(day => day.entries.length) };
  }).filter(header => header.days.length);
}

export async function actOnTimesheet(id: string, actorId: string, action: ApprovalAction, comments?: string, entryId?: string) {
  return prisma.$transaction(tx => actOnTimesheetInTransaction(tx, id, actorId, action, comments, entryId), {
    isolationLevel: "Serializable",
    maxWait: 10_000,
    timeout: 30_000, // headroom for a high-latency database
  });
}

export async function actOnTimesheetInTransaction(tx: ApprovalDatabase, id: string, actorId: string, action: ApprovalAction, comments?: string, entryId?: string) {
    const header = await readApprovalHeader(id, tx);
    assertNotSelfApproval(header.employeeId, actorId);
    if (!header.isActive || !["SUBMITTED", "PARTIALLY_APPROVED"].includes(header.status)) throw new Error("This timesheet is no longer awaiting approval.");
    const delegations = await tx.approvalDelegation.findMany({ where: { delegateeId: actorId, isActive: true, fromDate: { lte: new Date() }, toDate: { gte: new Date() } } });
    const actorIds = [actorId, ...delegations.map(item => item.delegatorId)];
    const allowed = eligibleEntryIds(header, actorIds);
    const entries = header.days.flatMap(day => day.entries);
    const targets = entries.filter(entry => allowed.has(entry.id) && (!entryId || entry.id === entryId));
    if (!targets.length) throw new Error("You cannot approve these timesheet entries or your own timesheet.");
    const entryIds = targets.map(entry => entry.id);
    const decisions = targets.map(entry => decideEntry(entry, entry.approvalRoute ? routeSchema.parse(entry.approvalRoute) : null, actorIds, action));
    await saveEntryDecisions(tx, decisions, actorId, comments);
    const decided = new Map(decisions.map(decision => [decision.entryId, decision.status]));
    const nextStatus = resolveTimesheetStatus(entries.map(entry => decided.get(entry.id) ?? entry.approvalStatus), action);
    await tx.timesheetHeader.update({ where: { id }, data: { status: nextStatus } });
    await tx.timesheetApproval.updateMany({ where: { timesheetHeaderId: id, status: "PENDING", isActive: true }, data: { isActive: false } });
    await tx.auditLog.create({ data: { userId: actorId, entity: "Timesheet", entityId: id, action, newValue: { entryIds, status: nextStatus } } });
}

type RouteProject = Header["days"][number]["entries"][number]["project"];

/**
 * Resolves approval routes for one employee, reusing database reads across
 * entries: allocations are loaded once, and each workflow and approver set is
 * read once. Submitting a week makes one round trip per distinct item instead
 * of several per entry, which matters on a high-latency database.
 */
export function createRouteResolver(
  tx: ApprovalDatabase,
  employeeId: string,
  countryCode: string,
  managerId: string | null,
) {
  let allocations: Promise<{ projectId: string | null; startDate: Date; endDate: Date | null; approvalWorkflowId: string | null }[]> | null = null;
  const workflows = new Map<string, ReturnType<typeof loadWorkflow>>();
  const activeApproverSets = new Map<string, Promise<boolean>>();

  function loadWorkflow(id: string) {
    return tx.projectApprovalWorkflow.findUniqueOrThrow({ where: { id }, include: { versions: { orderBy: { version: "desc" }, take: 1 } } });
  }

  return async function resolve(project: RouteProject, workDate: Date) {
    allocations ??= tx.employeeAllocation.findMany({
      where: { employeeId, isActive: true },
      select: { projectId: true, startDate: true, endDate: true, approvalWorkflowId: true },
    });
    const covering = (await allocations).filter(allocation =>
      allocation.projectId === project.id &&
      allocation.startDate <= workDate &&
      (allocation.endDate === null || allocation.endDate >= workDate));
    const overrides = [...new Set(covering.map(allocation => allocation.approvalWorkflowId).filter((id): id is string => !!id))];
    if (overrides.length > 1) throw new Error("Overlapping allocations have different approval workflows. Ask Finance to resolve them.");
    const workflowId = overrides[0] ?? project.approvalWorkflowId;
    let route: ApprovalRoute;
    let versionId: string | null = null;
    if (workflowId) {
      if (!workflows.has(workflowId)) workflows.set(workflowId, loadWorkflow(workflowId));
      const workflow = await workflows.get(workflowId)!;
      const version = workflow.versions[0];
      if (!workflow.isActive || !version) throw new Error("The selected approval workflow is inactive. Ask Finance to select an active workflow.");
      const resolved = resolveWorkflowRoute(employeeId, countryCode, project, managerId, countryRulesSchema.parse(version.rules));
      route = { ...resolved, countryCode: countryCode, workflowName: workflow.name, version: version.version };
      versionId = version.id;
    } else {
      route = { approverIds: resolveEntryApprovers(employeeId, project, managerId), mode: "ANY", countryCode: countryCode, workflowName: "Existing manager approval rules", version: 0 };
    }
    if (!route.approverIds.length) throw new Error("A reporting manager or project approver must be assigned before submission.");
    const key = [...new Set(route.approverIds)].sort().join(",");
    if (!activeApproverSets.has(key)) {
      const ids = key.split(",");
      activeApproverSets.set(key, tx.user.count({ where: { id: { in: ids }, isActive: true, status: { notIn: ["INACTIVE", "TERMINATED"] } } }).then(active => active === ids.length));
    }
    if (!(await activeApproverSets.get(key)!)) throw new Error("An approver is inactive. Ask Finance to update the project managers or reporting manager.");
    return { route, versionId };
  };
}

export async function resolveSubmissionRoute(
  tx: ApprovalDatabase,
  employeeId: string,
  countryCode: string,
  managerId: string | null,
  project: RouteProject,
  workDate: Date,
) {
  return createRouteResolver(tx, employeeId, countryCode, managerId)(project, workDate);
}

export async function createSubmissionApprovals(tx: ApprovalDatabase, id: string) {
  const header = await readApprovalHeader(id, tx);
  const reporting = header.employee.employeeReporting[0];
  const directManagerId = reporting?.manager.isActive ? reporting.managerId : null;
  const managerId =
    directManagerId && directManagerId !== header.employeeId
      ? directManagerId
      : await resolveNextApproverId(tx, header.employeeId);
  const resolve = createRouteResolver(tx, header.employeeId, header.employee.country.code, managerId);
  const assignments: { entry: Header["days"][number]["entries"][number]; ids: string[]; route: ApprovalRoute; versionId: string | null }[] = [];
  for (const day of header.days) for (const entry of day.entries) {
    const { route, versionId } = await resolve(entry.project, day.workDate);
    assignments.push({ entry, ids: route.mode === "SEQUENTIAL" ? route.approverIds.slice(0, 1) : route.approverIds, route, versionId });
  }
  if (assignments.some(item => !item.ids.length)) throw new Error("A reporting manager or project approver must be assigned before submission.");
  await tx.timesheetApproval.updateMany({ where: { OR: [{ timesheetHeaderId: id }, { timesheetEntryId: { in: assignments.map(item => item.entry.id) } }], isActive: true }, data: { isActive: false } });
  // Entries sharing a route are updated together; usually that is the whole week.
  const byRoute = new Map<string, { route: ApprovalRoute; versionId: string | null; entryIds: string[] }>();
  for (const { entry, route, versionId } of assignments) {
    const key = JSON.stringify([route, versionId]);
    const group = byRoute.get(key) ?? { route, versionId, entryIds: [] };
    group.entryIds.push(entry.id);
    byRoute.set(key, group);
  }
  for (const { route, versionId, entryIds } of byRoute.values()) {
    await tx.timesheetEntry.updateMany({ where: { id: { in: entryIds } }, data: { approvalStatus: "PENDING", approvalRoute: route, approvalWorkflowVersionId: versionId } });
  }
  await tx.timesheetApproval.createMany({
    data: assignments.flatMap(({ entry, ids }) => ids.map(approverId => ({ timesheetEntryId: entry.id, approverId, status: "PENDING" as const }))),
  });
}
