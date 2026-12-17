import type { Prisma } from "../../generated/prisma";
import type { prisma } from "../prisma";

export const SELF_APPROVAL_MESSAGE = "You can't approve your own request";

export class SelfApprovalError extends Error {
  readonly code = "SELF_APPROVAL" as const;
  readonly statusCode = 403 as const;

  constructor(message: string = SELF_APPROVAL_MESSAGE) {
    super(message);
    this.name = "SelfApprovalError";
  }
}

export function isSelfApprovalError(error: unknown): boolean {
  if (error instanceof SelfApprovalError) return true;
  if (error instanceof Error) {
    return error.message === SELF_APPROVAL_MESSAGE;
  }
  if (typeof error === "string") {
    return error === SELF_APPROVAL_MESSAGE;
  }
  return false;
}

export function assertNotSelfApproval(
  requesterId: string | null | undefined,
  actorId: string
): void {
  if (requesterId && requesterId === actorId) {
    throw new SelfApprovalError(SELF_APPROVAL_MESSAGE);
  }
}

export function getApprovalErrorStatus(
  error: unknown,
  defaultStatus: number = 400
): number {
  if (isSelfApprovalError(error)) return 403;
  const msg = error instanceof Error ? error.message : typeof error === "string" ? error : "";
  if (msg === "Unauthorized") return 401;
  if (msg === "Forbidden") return 403;
  return defaultStatus;
}

export type ApproverResolutionSource =
  | "ASSIGNED_APPROVER"
  | "REPORTING_MANAGER"
  | "NEXT_LEVEL_MANAGER"
  | "ADMIN_HR_FALLBACK";

export interface ApproverResolutionResult {
  approverId: string | null;
  source: ApproverResolutionSource | null;
}

export interface FallbackCandidateUser {
  id: string;
  roleNames: string[];
  departmentName?: string | null;
  designationName?: string | null;
}

export interface ApproverGraph {
  activeUserIds: Set<string>;
  reportingManagerByEmployee: Map<string, string>;
  fallbackApproverIds: string[];
}

const ADMIN_ROLE_PRIORITY = ["admin", "tmg", "hr"];

function normalizeRole(name: string): string {
  return name.trim().toLowerCase().replace(/[_-]+/g, " ");
}

function isHrDepartmentOrRole(user: FallbackCandidateUser): boolean {
  if (user.roleNames.some((r) => normalizeRole(r) === "hr")) return true;
  if (user.departmentName && /\bhr\b|human\s*resource/i.test(user.departmentName)) {
    return true;
  }
  return false;
}

/**
 * Orders fallback users deterministically:
 *   1. Active Admin / TMG / HR role users
 *   2. Active Support - HR department managers/leads, then other HR staff
 */
export function buildFallbackApproverIds(users: FallbackCandidateUser[]): string[] {
  const ranked: { id: string; priority: number }[] = [];
  for (const user of users) {
    const normalizedRoles = user.roleNames.map(normalizeRole);
    const hasAdmin = normalizedRoles.some((r) => ADMIN_ROLE_PRIORITY.includes(r));
    const isHr = isHrDepartmentOrRole(user);
    if (!hasAdmin && !isHr) continue;

    let priority = 3;
    if (normalizedRoles.includes("admin")) {
      priority = 0;
    } else if (hasAdmin) {
      priority = 1;
    } else if (
      user.designationName &&
      /\b(manager|lead|head|director)\b/i.test(user.designationName)
    ) {
      priority = 2;
    }
    ranked.push({ id: user.id, priority });
  }

  ranked.sort((a, b) => a.priority - b.priority || a.id.localeCompare(b.id));
  return [...new Set(ranked.map((r) => r.id))];
}

/**
 * Pure hierarchical approver resolution:
 * - If non-self active candidate approvers are present, keep them.
 * - Otherwise (would be requester themselves, or none assigned), walk up the
 *   active reporting chain: reporting manager -> next active manager up ->
 *   Admin/HR fallback. Never returns `requesterId`.
 */
export function resolveNextApproverFromGraph(params: {
  requesterId: string;
  graph: ApproverGraph;
  candidateApproverIds?: readonly (string | null | undefined)[];
}): ApproverResolutionResult {
  const { requesterId, graph, candidateApproverIds = [] } = params;

  for (const candidateId of candidateApproverIds) {
    if (
      candidateId &&
      candidateId !== requesterId &&
      graph.activeUserIds.has(candidateId)
    ) {
      return { approverId: candidateId, source: "ASSIGNED_APPROVER" };
    }
  }

  const visited = new Set<string>([requesterId]);
  let currentId: string | undefined = graph.reportingManagerByEmployee.get(requesterId);
  let depth = 0;

  while (currentId) {
    if (visited.has(currentId)) {
      break;
    }
    visited.add(currentId);

    if (currentId !== requesterId && graph.activeUserIds.has(currentId)) {
      return {
        approverId: currentId,
        source: depth === 0 ? "REPORTING_MANAGER" : "NEXT_LEVEL_MANAGER",
      };
    }

    currentId = graph.reportingManagerByEmployee.get(currentId);
    depth += 1;
  }

  for (const fallbackId of graph.fallbackApproverIds) {
    if (fallbackId !== requesterId && graph.activeUserIds.has(fallbackId)) {
      return { approverId: fallbackId, source: "ADMIN_HR_FALLBACK" };
    }
  }

  return { approverId: null, source: null };
}

export type ApprovalDbClient = Prisma.TransactionClient | typeof prisma;

export async function loadApproverGraph(db: ApprovalDbClient): Promise<ApproverGraph> {
  const [activeUsers, reportingRows] = await Promise.all([
    db.user.findMany({
      where: {
        isActive: true,
        status: { notIn: ["INACTIVE", "TERMINATED"] },
      },
      select: {
        id: true,
        department: { select: { name: true } },
        designation: { select: { name: true } },
        userRoles: {
          where: { isActive: true, role: { isActive: true } },
          select: { role: { select: { name: true } } },
        },
      },
    }),
    db.employeeReporting.findMany({
      where: { isActive: true },
      orderBy: { effectiveFrom: "desc" },
      select: { employeeId: true, managerId: true },
    }),
  ]);

  const activeUserIds = new Set<string>();
  const fallbackCandidates: FallbackCandidateUser[] = [];

  for (const user of activeUsers) {
    activeUserIds.add(user.id);
    fallbackCandidates.push({
      id: user.id,
      roleNames: user.userRoles.map((ur) => ur.role.name),
      departmentName: user.department?.name ?? null,
      designationName: user.designation?.name ?? null,
    });
  }

  // Keep the most recent active reporting line per employee.
  const reportingManagerByEmployee = new Map<string, string>();
  for (const row of reportingRows) {
    if (!reportingManagerByEmployee.has(row.employeeId)) {
      reportingManagerByEmployee.set(row.employeeId, row.managerId);
    }
  }

  return {
    activeUserIds,
    reportingManagerByEmployee,
    fallbackApproverIds: buildFallbackApproverIds(fallbackCandidates),
  };
}

export async function resolveNextApproverId(
  db: ApprovalDbClient,
  requesterId: string,
  candidateApproverIds?: readonly (string | null | undefined)[]
): Promise<string | null> {
  const graph = await loadApproverGraph(db);
  return resolveNextApproverFromGraph({
    requesterId,
    graph,
    candidateApproverIds,
  }).approverId;
}
