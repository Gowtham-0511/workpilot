/** Real people and projects the route simulator can run against. Serializable for the client. */
export interface SimulationPerson {
  id: string;
  displayName: string;
  email: string;
  /** Active and not inactive/terminated: the same test submission uses for approvers. */
  isActive: boolean;
  countryCode: string | null;
  /** Latest active reporting manager, matching what timesheet submission uses. */
  reportingManagerId: string | null;
}

export interface SimulationMember {
  employeeId: string;
  /** Allocation-level workflow override; wins over the project's workflow. */
  approvalWorkflowId: string | null;
}

export interface SimulationProject {
  id: string;
  name: string;
  projectCode: string;
  approvalWorkflowId: string | null;
  projectManagerId: string | null;
  deliveryManagerId: string | null;
  offshoreLeadId: string | null;
  onsiteLeadId: string | null;
  members: SimulationMember[];
}

export interface SimulationDirectory {
  projects: SimulationProject[];
  people: SimulationPerson[];
}

/** Everyone who can submit time on a project: allocated members plus its leaders. */
export function projectSubmitters(project: SimulationProject): string[] {
  const leaders = [project.projectManagerId, project.deliveryManagerId, project.offshoreLeadId, project.onsiteLeadId];
  return [...new Set([...project.members.map((member) => member.employeeId), ...leaders.filter((id): id is string => Boolean(id))])];
}

/** Workflow that applies to this employee on this project: allocation override, else the project's. */
export function effectiveWorkflowId(project: SimulationProject, employeeId: string): string | null {
  const overrides = [...new Set(project.members
    .filter((member) => member.employeeId === employeeId && member.approvalWorkflowId)
    .map((member) => member.approvalWorkflowId))];
  return overrides[0] ?? project.approvalWorkflowId;
}
