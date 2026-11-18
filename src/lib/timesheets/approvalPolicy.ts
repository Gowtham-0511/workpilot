export function resolveEntryApprovers(employeeId: string, project: { projectManagerId: string | null; deliveryManagerId: string | null; isActive: boolean } | null, reportingManagerId: string | null): string[] {
  let ids: (string | null)[];
  if (project?.projectManagerId === employeeId) ids = [reportingManagerId];
  else if (project?.deliveryManagerId === employeeId) ids = [project.projectManagerId || reportingManagerId];
  else if (project?.isActive) ids = [project.projectManagerId, project.deliveryManagerId];
  else ids = [reportingManagerId];
  const approvers = [...new Set(ids.filter((id): id is string => !!id && id !== employeeId))];
  return approvers.length ? approvers : reportingManagerId && reportingManagerId !== employeeId ? [reportingManagerId] : [];
}
