/**
 * Overdue timesheet rows are one per employee-week, and whether a week is
 * overdue does not depend on the project. So the overdue count for one project
 * equals the rows, from the DM's full overdue list, that belong to that
 * project's members. This lets the projects list compute the overdue list once
 * instead of once per project.
 */
export function countOverdueRowsForMembers(overdueEmployeeIds: readonly string[], projectMemberIds: readonly string[]): number {
  const members = new Set(projectMemberIds);
  return overdueEmployeeIds.filter((employeeId) => members.has(employeeId)).length;
}
