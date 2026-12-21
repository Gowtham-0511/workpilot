/**
 * Whether an employee may log time on a project on a given day.
 *
 * Two kinds of dates are enforced:
 * - the project's own start and end dates, for every project (DF_0026);
 * - the employee's allocation dates on that project. Projects the employee
 *   leads, and the Bench project, are not governed by allocations.
 *
 * Day keys are "YYYY-MM-DD". Dates are stored as UTC midnight, so they are keyed
 * with toISOString(); timesheet days use formatDateKey (also UTC).
 */

export interface AllocationEnd {
  projectId: string;
  /** "YYYY-MM-DD"; omitted or null means it has no start limit. */
  startDate?: string | null;
  /** "YYYY-MM-DD", or null for open-ended. */
  endDate: string | null;
}

export interface ProjectWindow {
  projectId: string;
  /** "YYYY-MM-DD" or null. */
  startDate: string | null;
  /** "YYYY-MM-DD" or null. */
  endDate: string | null;
}

export interface ProjectDayRules {
  /** Latest end date per allocated project; null means open-ended. */
  lastDayByProject: Map<string, string | null>;
  /** Earliest start date per allocated project; null means no start limit. */
  firstDayByProject: Map<string, string | null>;
  /** The project's own start and end dates. */
  projectWindows: Map<string, { startDate: string | null; endDate: string | null }>;
  /** Projects not limited by allocation dates (led projects, Bench). */
  unrestricted: Set<string>;
}

function widen(map: Map<string, string | null>, projectId: string, value: string | null, keep: (current: string, next: string) => boolean) {
  if (!map.has(projectId)) return void map.set(projectId, value);
  const current = map.get(projectId)!;
  // Any allocation without a limit keeps that side open.
  if (current === null || value === null) map.set(projectId, null);
  else if (keep(current, value)) map.set(projectId, value);
}

export function buildProjectDayRules(
  allocations: AllocationEnd[],
  unrestrictedProjectIds: Iterable<string>,
  projectWindows: ProjectWindow[] = []
): ProjectDayRules {
  const lastDayByProject = new Map<string, string | null>();
  const firstDayByProject = new Map<string, string | null>();
  for (const { projectId, startDate, endDate } of allocations) {
    widen(lastDayByProject, projectId, endDate, (current, next) => next > current);
    widen(firstDayByProject, projectId, startDate ?? null, (current, next) => next < current);
  }
  return {
    lastDayByProject,
    firstDayByProject,
    projectWindows: new Map(projectWindows.map((w) => [w.projectId, { startDate: w.startDate, endDate: w.endDate }])),
    unrestricted: new Set(unrestrictedProjectIds),
  };
}

export type ClosedReason =
  | { kind: "beforeProjectStart"; date: string }
  | { kind: "afterProjectEnd"; date: string }
  | { kind: "beforeAllocationStart"; date: string }
  | { kind: "afterAllocationEnd"; date: string };

/** Why this project is closed for time on this day, or null when it is open. */
export function closedReason(rules: ProjectDayRules, projectId: string, dayKey: string): ClosedReason | null {
  const window = rules.projectWindows.get(projectId);
  if (window?.startDate && dayKey < window.startDate) return { kind: "beforeProjectStart", date: window.startDate };
  if (window?.endDate && dayKey > window.endDate) return { kind: "afterProjectEnd", date: window.endDate };
  if (rules.unrestricted.has(projectId)) return null;
  const firstDay = rules.firstDayByProject.get(projectId);
  if (firstDay && dayKey < firstDay) return { kind: "beforeAllocationStart", date: firstDay };
  const lastDay = rules.lastDayByProject.get(projectId);
  if (lastDay && dayKey > lastDay) return { kind: "afterAllocationEnd", date: lastDay };
  return null;
}

/** True when the employee may log time on this project on this day. */
export function isProjectOpenOn(rules: ProjectDayRules, projectId: string, dayKey: string): boolean {
  return closedReason(rules, projectId, dayKey) === null;
}

/** Plain-language explanation of a closed day, naming the project. */
export function describeClosedReason(reason: ClosedReason, projectCode: string): string {
  switch (reason.kind) {
    case "beforeProjectStart":
      return `${projectCode} starts on ${reason.date}`;
    case "afterProjectEnd":
      return `${projectCode} ended on ${reason.date}`;
    case "beforeAllocationStart":
      return `Your allocation to ${projectCode} starts on ${reason.date}`;
    case "afterAllocationEnd":
      return `Your allocation to ${projectCode} ended on ${reason.date}`;
  }
}

/** The allocation's last day for this project, or null if it has none. */
export function lastAllocatedDay(rules: ProjectDayRules, projectId: string): string | null {
  if (rules.unrestricted.has(projectId)) return null;
  return rules.lastDayByProject.get(projectId) ?? null;
}

/** Entries with hours on a day the project is closed to this employee. */
export function entriesAfterAllocationEnd<T extends { projectId: string; dayKey: string; hours: number }>(
  rules: ProjectDayRules,
  entries: T[]
): T[] {
  return entries.filter((e) => e.hours > 0 && !isProjectOpenOn(rules, e.projectId, e.dayKey));
}
