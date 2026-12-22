import {
  findProjectsWithAllocations,
  findAssignableUsers,
  findEligibleDeliveryManagers,
  findProjectRoles,
  findWorkflowsForAllocations,
} from "./repository";
import { countCurrentProjects } from "./projectCounts";
import type { ProjectLeaderOption } from "../projects/rules";
import type { FinanceProjectRow, FinanceProjectMember } from "@/actions/finance-project-allocations";
import { countryRulesSchema } from "@/lib/workflows/rules";
import { toDateOnly } from "@/lib/finance/projectResourcing";

export async function loadAllocationsWorkspaceData(): Promise<{
  projects: FinanceProjectRow[];
  /** Projects each employee is currently on, by employee ID. */
  projectCounts: Record<string, number>;
  users: {
    id: string;
    displayName: string;
    firstName: string;
    lastName: string;
    employeeCode: string;
    country?: { code: string; name: string };
  }[];
  eligibleManagers: ProjectLeaderOption[];
  projectRoles: { id: string; name: string }[];
}> {
  const [rawProjects, users, rawEligibleManagers, projectRoles, rawWorkflows] =
    await Promise.all([
      findProjectsWithAllocations(),
      findAssignableUsers(),
      findEligibleDeliveryManagers(),
      findProjectRoles(),
      findWorkflowsForAllocations(),
    ]);
  const eligibleManagers: ProjectLeaderOption[] = rawEligibleManagers.map((manager) => ({
    ...manager,
    isEligibleManager: true,
  }));

  const workflowCatalog = rawWorkflows.flatMap((wf) => {
    const latest = wf.versions[0];
    if (!latest) return [];
    try {
      return [
        {
          id: wf.id,
          name: wf.name,
          description: wf.description,
          version: latest.version,
          rules: countryRulesSchema.parse(latest.rules),
        },
      ];
    } catch {
      return [];
    }
  });

  // Build project rows
  // Filter out any internal Bench pseudo-project to focus purely on delivery projects
  const clientProjects = rawProjects.filter(
    (p) =>
      p.projectCode.toUpperCase() !== "BENCH" &&
      p.name.toLowerCase() !== "bench"
  );

  const projects: FinanceProjectRow[] = clientProjects.map((p) => {
    const allocByUser = new Map(
      p.allocations.map((a) => [
        a.employeeId,
        {
          id: a.id,
          workflowId: a.approvalWorkflowId,
          startDate: toDateOnly(a.startDate),
          endDate: toDateOnly(a.endDate),
          extraTaskCount: a._count.taskGrants,
        },
      ])
    );

    const members: FinanceProjectMember[] = p.members
      .filter((m) => m.userId !== p.deliveryManagerId)
      .map((m) => {
        const alloc = allocByUser.get(m.userId);
        return {
          allocationId: alloc?.id ?? null,
          approvalWorkflowId: alloc?.workflowId ?? null,
          memberId: m.id,
          userId: m.userId,
          name: m.user.displayName,
          roleName: m.projectRole.name,
          startDate: alloc?.startDate ?? null,
          endDate: alloc?.endDate ?? null,
          extraTaskCount: alloc?.extraTaskCount ?? 0,
        };
      });

    // Also include any active allocations for this project not explicitly in ProjectMember
    const memberUserIds = new Set(members.map((m) => m.userId));
    if (p.deliveryManagerId) {
      memberUserIds.add(p.deliveryManagerId);
    }

    for (const a of p.allocations) {
      if (!memberUserIds.has(a.employeeId) && a.employeeId !== p.deliveryManagerId) {
        const user = users.find((u) => u.id === a.employeeId);
        if (user) {
          members.push({
            allocationId: a.id,
            approvalWorkflowId: a.approvalWorkflowId,
            memberId: `alloc-${a.id}`,
            userId: a.employeeId,
            name: user.displayName || `${user.firstName} ${user.lastName}`,
            roleName: "Team Member",
            startDate: toDateOnly(a.startDate),
            endDate: toDateOnly(a.endDate),
            extraTaskCount: a._count.taskGrants,
          });
          memberUserIds.add(a.employeeId);
        }
      }
    }

    const employeeCountries = Object.fromEntries(
      users.map((u) => [u.id, u.country?.code ?? "IN"])
    );

    return {
      id: p.id,
      projectCode: p.projectCode,
      approvalWorkflowId: p.approvalWorkflowId,
      projectManagerId: p.projectManagerId,
      employeeCountries,
      workflowOptions: workflowCatalog,
      name: p.name,
      clientName: p.client.name,
      deliveryManagerId: p.deliveryManagerId,
      deliveryManagerName: p.deliveryManager?.displayName ?? null,
      members,
      projectEndDate: toDateOnly(p.endDate),
    };
  });

  return {
    projects,
    projectCounts: countCurrentProjects(clientProjects.flatMap((p) => p.allocations), new Date()),
    users,
    eligibleManagers,
    projectRoles,
  };
}

