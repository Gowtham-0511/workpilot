import { z } from "zod";
import type { Prisma } from "../../generated/prisma";

/**
 * Per-employee task grants.
 *
 * An employee may log time against a project task when it is either
 *   - project-wide (every allocated member sees it), or
 *   - granted to them through an active grant on an active allocation.
 */

export const memberTaskGrantsQuerySchema = z.object({
  allocationId: z.string().min(1),
});

export const setMemberTaskGrantsSchema = z.object({
  allocationId: z.string().min(1),
  taskIds: z.array(z.string().min(1)).max(200).transform((ids) => [...new Set(ids)]),
});
export type SetMemberTaskGrantsInput = z.input<typeof setMemberTaskGrantsSchema>;

/** Prisma filter: activities this employee is allowed to see on its projects. */
export function visibleToEmployeeWhere(employeeId: string): Prisma.ProjectActivityWhereInput {
  return {
    OR: [
      { isProjectWide: true },
      { employeeGrants: { some: { isActive: true, employeeAllocation: { employeeId, isActive: true } } } },
    ],
  };
}

/** Active, usable activities on the given projects that this employee can log time against. */
export function employeeActivityWhere(employeeId: string, projectIds: readonly string[]): Prisma.ProjectActivityWhereInput {
  return {
    projectId: { in: [...projectIds] },
    isActive: true,
    AND: [{ OR: [{ taskId: null }, { task: { isActive: true } }] }, visibleToEmployeeWhere(employeeId)],
  };
}

export interface GrantPlan {
  /** Tasks to grant (new or re-activated). */
  grant: string[];
  /** Tasks whose grant must be revoked. */
  revoke: string[];
  /** Requested tasks dropped because the whole project already has them. */
  alreadyOnProject: string[];
}

/**
 * Works out the grant changes for one allocation.
 * Tasks the project already has for everyone are never granted individually.
 */
export function planGrantChanges(
  currentlyGranted: readonly string[],
  requested: readonly string[],
  projectWide: readonly string[],
): GrantPlan {
  const wide = new Set(projectWide);
  const desired = new Set(requested.filter((id) => !wide.has(id)));
  const current = new Set(currentlyGranted);
  return {
    grant: [...desired].filter((id) => !current.has(id)),
    revoke: [...current].filter((id) => !desired.has(id)),
    alreadyOnProject: requested.filter((id) => wide.has(id)),
  };
}
