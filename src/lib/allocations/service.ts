import {
  findProjectsWithAllocations,
  findEmployeesWithAllocations,
  findAssignableUsers,
  findEligibleDeliveryManagers,
  findProjectRoles,
  findWorkflowsForAllocations,
} from "./repository";
import type { AllocationTelemetryMetrics } from "./rules";
import type { ProjectLeaderOption } from "../projects/rules";
import type { FinanceProjectRow, FinanceProjectMember } from "@/actions/finance-project-allocations";
import type { FinanceEmployeeAllocations, FinanceAllocationLine } from "@/actions/finance-allocations";
import { countryRulesSchema } from "@/lib/workflows/rules";
import { toDateOnly } from "@/lib/finance/projectResourcing";

export async function loadAllocationsWorkspaceData(): Promise<{
  projects: FinanceProjectRow[];
  employees: FinanceEmployeeAllocations[];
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
  metrics: AllocationTelemetryMetrics;
}> {
  const [rawProjects, rawEmpData, users, rawEligibleManagers, projectRoles, rawWorkflows] =
    await Promise.all([
      findProjectsWithAllocations(),
      findEmployeesWithAllocations(),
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

  // Build employee allocations structure
  const groupedEmployees = new Map<string, FinanceEmployeeAllocations>();

  // Pre-seed all users with 0% allocated (100% Bench)
  for (const u of rawEmpData.allUsers) {
    groupedEmployees.set(u.id, {
      employeeId: u.id,
      employeeName: u.displayName || `${u.firstName} ${u.lastName}`,
      employeeCode: u.employeeCode,
      total: 0,
      lines: [],
    });
  }

  // Populate active allocation lines
  for (const a of rawEmpData.allocations) {
    const entry = groupedEmployees.get(a.employeeId);
    if (!entry) continue;

    const pct = Number(a.allocationPercentage);
    const line: FinanceAllocationLine = {
      id: a.id,
      projectId: a.projectId,
      projectName: a.project?.name ?? "Bench",
      projectCode: a.project?.projectCode ?? "BENCH",
      allocationStatus: a.allocationStatus,
      allocationPercentage: pct,
    };

    entry.lines.push(line);
    entry.total = Math.round((entry.total + pct) * 100) / 100;
  }

  // Sort employees: over capacity (>100%) first, then partially allocated, then balanced, then full bench
  const employees: FinanceEmployeeAllocations[] = Array.from(
    groupedEmployees.values()
  ).sort((a, b) => {
    const aOver = a.total > 100;
    const bOver = b.total > 100;
    if (aOver && !bOver) return -1;
    if (!aOver && bOver) return 1;

    // Both over or neither over -> sort by total descending, then by name
    if (b.total !== a.total) return b.total - a.total;
    return a.employeeName.localeCompare(b.employeeName);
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
          pct: Number(a.allocationPercentage),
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
          allocationPercentage: alloc?.pct ?? 0,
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
            allocationPercentage: Number(a.allocationPercentage),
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
      totalAllocated:
        Math.round(
          members.reduce((s, m) => s + m.allocationPercentage, 0) * 100
        ) / 100,
    };
  });

  // Calculate Executive Metrics
  const totalProjects = projects.length;
  const projectsWithDm = projects.filter((p) => Boolean(p.deliveryManagerId)).length;
  const projectsNeedingDm = totalProjects - projectsWithDm;
  const dmCoveragePercent =
    totalProjects > 0 ? Math.round((projectsWithDm / totalProjects) * 100) : 0;

  const staffedProjectsCount = projects.filter((p) => p.members.length > 0).length;
  const staffedCoveragePercent =
    totalProjects > 0 ? Math.round((staffedProjectsCount / totalProjects) * 100) : 0;

  const allStaffedUserIds = new Set<string>();
  let totalAllocationsCount = 0;
  for (const p of projects) {
    for (const m of p.members) {
      allStaffedUserIds.add(m.userId);
      totalAllocationsCount++;
    }
  }
  const totalUniqueStaffedMembers = allStaffedUserIds.size;

  const totalWorkforce = employees.length;
  const fullBenchCount = employees.filter((e) => e.total === 0).length;
  const fullyAllocatedCount = employees.filter((e) => e.total === 100).length;
  const partiallyAllocatedCount = employees.filter(
    (e) => e.total > 0 && e.total < 100
  ).length;
  const overCapacityCount = employees.filter((e) => e.total > 100).length;
  const multiProjectCount = employees.filter((e) => e.lines.length > 1).length;
  const singleProjectCount = Math.max(0, totalUniqueStaffedMembers - multiProjectCount);

  const balancedCapacityPercent =
    totalWorkforce > 0
      ? Math.round((fullyAllocatedCount / totalWorkforce) * 100)
      : 0;

  const metrics: AllocationTelemetryMetrics = {
    totalProjects,
    projectsWithDm,
    projectsNeedingDm,
    dmCoveragePercent,
    staffedProjectsCount,
    staffedCoveragePercent,
    totalAllocationsCount,
    totalUniqueStaffedMembers,
    multiProjectCount,
    singleProjectCount,
    totalWorkforce,
    fullBenchCount,
    fullyAllocatedCount,
    partiallyAllocatedCount,
    overCapacityCount,
    balancedCapacityPercent,
  };

  return {
    projects,
    employees,
    users,
    eligibleManagers,
    projectRoles,
    metrics,
  };
}

