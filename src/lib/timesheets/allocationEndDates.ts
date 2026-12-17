/**
 * Whether an employee may still log time on a project on a given day, based on
 * the end dates of their project allocations.
 *
 * Only end dates are enforced. Projects the employee leads, and the Bench
 * project, are not governed by allocations and stay open.
 *
 * Day keys are "YYYY-MM-DD". Allocation end dates are stored as UTC midnight,
 * so they are keyed with toISOString(); timesheet days use formatDateKey (also UTC).
 */

export interface AllocationEnd {
  projectId: string;
  /** "YYYY-MM-DD", or null for open-ended. */
  endDate: string | null;
}

export interface ProjectDayRules {
  /** Latest end date per allocated project; null means open-ended. */
  lastDayByProject: Map<string, string | null>;
  /** Projects not limited by allocation end dates (led projects, Bench). */
  unrestricted: Set<string>;
}

export function buildProjectDayRules(
  allocations: AllocationEnd[],
  unrestrictedProjectIds: Iterable<string>
): ProjectDayRules {
  const lastDayByProject = new Map<string, string | null>();
  for (const { projectId, endDate } of allocations) {
    if (!lastDayByProject.has(projectId)) {
      lastDayByProject.set(projectId, endDate);
      continue;
    }
    const current = lastDayByProject.get(projectId)!;
    // Any open-ended allocation keeps the project open.
    if (current === null || endDate === null) lastDayByProject.set(projectId, null);
    else if (endDate > current) lastDayByProject.set(projectId, endDate);
  }
  return { lastDayByProject, unrestricted: new Set(unrestrictedProjectIds) };
}

/** True when the employee may log time on this project on this day. */
export function isProjectOpenOn(rules: ProjectDayRules, projectId: string, dayKey: string): boolean {
  if (rules.unrestricted.has(projectId)) return true;
  if (!rules.lastDayByProject.has(projectId)) return true; // not governed by an allocation
  const lastDay = rules.lastDayByProject.get(projectId)!;
  return lastDay === null || dayKey <= lastDay;
}

/** The allocation's last day for this project, or null if it has none. */
export function lastAllocatedDay(rules: ProjectDayRules, projectId: string): string | null {
  if (rules.unrestricted.has(projectId)) return null;
  return rules.lastDayByProject.get(projectId) ?? null;
}

/** Entries with hours on a day after the employee's allocation ended. */
export function entriesAfterAllocationEnd<T extends { projectId: string; dayKey: string; hours: number }>(
  rules: ProjectDayRules,
  entries: T[]
): T[] {
  return entries.filter((e) => e.hours > 0 && !isProjectOpenOn(rules, e.projectId, e.dayKey));
}
