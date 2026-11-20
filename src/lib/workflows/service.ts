import { z } from "zod";
import {
  countryRulesSchema,
  workflowSchema,
  usesCustomApprovers,
  type CountryRules,
  type EnrichedWorkflowRecord,
  type WorkflowRecord,
  type WorkflowTelemetryMetrics,
} from "./rules";
import {
  readWorkflows,
  findEnrichedWorkflows,
  findActiveCountries,
  findSimulationProjects,
  findSimulationPeople,
  findActiveWorkflowApprovers,
  publishWorkflowRecord,
  setWorkflowAssignment,
  setWorkflowActiveRecord,
  duplicateWorkflowRecord,
} from "./repository";
import type { SimulationDirectory, SimulationPerson } from "./simulationData";

const INACTIVE_STATUSES = new Set(["INACTIVE", "TERMINATED"]);

/** Builds the simulator's people directory using the same reporting rules as submission. */
async function loadSimulationDirectory(
  projects: Awaited<ReturnType<typeof findSimulationProjects>>
): Promise<SimulationDirectory> {
  const ids = new Set<string>();
  for (const project of projects) {
    for (const id of [project.projectManagerId, project.deliveryManagerId, project.offshoreLeadId, project.onsiteLeadId]) {
      if (id) ids.add(id);
    }
    for (const allocation of project.allocations) ids.add(allocation.employeeId);
  }
  const people = new Map<string, SimulationPerson>();
  for (const user of await findSimulationPeople([...ids])) {
    const reporting = user.employeeReporting[0];
    const manager = reporting?.manager;
    people.set(user.id, {
      id: user.id,
      displayName: user.displayName,
      email: user.email,
      isActive: user.isActive && !INACTIVE_STATUSES.has(user.status),
      countryCode: user.country.code,
      reportingManagerId: manager?.isActive ? manager.id : null,
    });
    if (manager && !people.has(manager.id)) {
      people.set(manager.id, {
        id: manager.id,
        displayName: manager.displayName,
        email: manager.email,
        isActive: manager.isActive && !INACTIVE_STATUSES.has(manager.status),
        countryCode: null,
        reportingManagerId: null,
      });
    }
  }
  return {
    people: [...people.values()],
    projects: projects.map((project) => ({
      id: project.id,
      name: project.name,
      projectCode: project.projectCode,
      approvalWorkflowId: project.approvalWorkflowId,
      projectManagerId: project.projectManagerId,
      deliveryManagerId: project.deliveryManagerId,
      offshoreLeadId: project.offshoreLeadId,
      onsiteLeadId: project.onsiteLeadId,
      members: project.allocations.map((allocation) => ({
        employeeId: allocation.employeeId,
        approvalWorkflowId: allocation.approvalWorkflowId,
      })),
    })),
  };
}

export async function loadWorkflowCatalog(): Promise<WorkflowRecord[]> {
  return (await readWorkflows()).flatMap((workflow) => {
    const latest = workflow.versions[0];
    return latest
      ? [
          {
            id: workflow.id,
            name: workflow.name,
            description: workflow.description,
            isActive: workflow.isActive,
            version: latest.version,
            rules: countryRulesSchema.parse(latest.rules),
          },
        ]
      : [];
  });
}

export async function loadWorkflowWorkspaceData(): Promise<{
  workflows: EnrichedWorkflowRecord[];
  countries: { id: string; code: string; name: string; currency: string }[];
  simulation: SimulationDirectory;
  metrics: WorkflowTelemetryMetrics;
  approvers: Awaited<ReturnType<typeof findActiveWorkflowApprovers>>;
}> {
  const [rawWorkflows, rawCountries, rawSimulationProjects, approvers] = await Promise.all([
    findEnrichedWorkflows(),
    findActiveCountries(),
    findSimulationProjects(),
    findActiveWorkflowApprovers(),
  ]);

  const workflows: EnrichedWorkflowRecord[] = rawWorkflows.flatMap((workflow) => {
    const latest = workflow.versions[0];
    if (!latest) return [];

    let parsedLatestRules: CountryRules;
    try {
      parsedLatestRules = countryRulesSchema.parse(latest.rules);
    } catch {
      // Fallback in case of malformed rules
      parsedLatestRules = [{ countryCode: "*", approver: "PROJECT_MANAGER" }];
    }

    const allVersions = workflow.versions.map((v) => {
      let parsedRules: CountryRules;
      try {
        parsedRules = countryRulesSchema.parse(v.rules);
      } catch {
        parsedRules = [{ countryCode: "*", approver: "PROJECT_MANAGER" }];
      }
      return {
        id: v.id,
        version: v.version,
        rules: parsedRules,
        createdAt: v.createdAt.toISOString(),
      };
    });

    return [
      {
        id: workflow.id,
        name: workflow.name,
        description: workflow.description,
        isActive: workflow.isActive,
        version: latest.version,
        rules: parsedLatestRules,
        createdAt: workflow.createdAt.toISOString(),
        updatedAt: workflow.updatedAt.toISOString(),
        projectCount: workflow._count.projects,
        allocationCount: workflow._count.allocations,
        versionsCount: workflow._count.versions,
        allVersions,
        activeProjectsPreview: workflow.projects.map((p) => ({
          id: p.id,
          name: p.name,
          projectCode: p.projectCode,
        })),
      },
    ];
  });

  // Calculate Metrics
  const totalWorkflows = workflows.length;
  const activeWorkflows = workflows.filter((w) => w.isActive).length;
  const inactiveWorkflows = totalWorkflows - activeWorkflows;

  let totalPublishedVersions = 0;
  let boundActiveProjects = 0;
  let boundActiveAllocations = 0;
  const mappedCountries = new Set<string>();

  const approverBreakdown = {
    pmOnly: 0,
    dmOnly: 0,
    eitherManager: 0,
    bothManagers: 0,
  };

  for (const wf of workflows) {
    totalPublishedVersions += wf.versionsCount;
    boundActiveProjects += wf.projectCount;
    boundActiveAllocations += wf.allocationCount;

    if (wf.isActive) {
      for (const rule of wf.rules) {
        if (rule.countryCode !== "*") {
          mappedCountries.add(rule.countryCode);
        }
        if (rule.approver === "PROJECT_MANAGER") approverBreakdown.pmOnly += 1;
        else if (rule.approver === "DELIVERY_MANAGER") approverBreakdown.dmOnly += 1;
        else if (rule.approver === "EITHER_MANAGER") approverBreakdown.eitherManager += 1;
        else if (rule.approver === "BOTH_MANAGERS") approverBreakdown.bothManagers += 1;
      }
    }
  }

  const metrics: WorkflowTelemetryMetrics = {
    totalWorkflows,
    activeWorkflows,
    inactiveWorkflows,
    totalPublishedVersions,
    boundActiveProjects,
    boundActiveAllocations,
    countriesCoveredCount: mappedCountries.size,
    totalActiveCountriesCount: rawCountries.length,
    approverBreakdown,
  };

  const simulation = await loadSimulationDirectory(rawSimulationProjects);

  return {
    workflows,
    countries: rawCountries,
    simulation,
    metrics,
    approvers,
  };
}

export async function publishWorkflow(input: unknown, actorId: string) {
  const workflow = workflowSchema.parse(input);
  const ids = [...new Set(workflow.rules.flatMap(rule => [
    ...(usesCustomApprovers(rule.approver) ? rule.levels ?? [] : []),
    ...Object.values(rule.roleRoutes ?? {}).flatMap(route => route?.levels ?? []),
  ].filter(level => level.startsWith("user:")).map(level => level.slice(5))))];
  if (ids.length && (await findActiveWorkflowApprovers(ids)).length !== ids.length) {
    throw new Error("Choose an active user for each named approval level.");
  }
  return publishWorkflowRecord(workflow, actorId);
}

export async function assignWorkflow(input: unknown, actorId: string) {
  const value = z
    .object({
      projectId: z.string().min(1).optional(),
      allocationId: z.string().min(1).optional(),
      workflowId: z.string().min(1).nullable(),
    })
    .refine((v) => !!v.projectId !== !!v.allocationId, "Choose a project or an allocation.")
    .parse(input);
  return setWorkflowAssignment(value, value.workflowId, actorId);
}

export async function setWorkflowActive(
  id: string,
  isActive: boolean,
  actorId: string
) {
  const value = z
    .object({ id: z.string().min(1), isActive: z.boolean() })
    .parse({ id, isActive });
  return setWorkflowActiveRecord(value.id, value.isActive, actorId);
}

export async function duplicateWorkflow(id: string, actorId: string) {
  const value = z.string().min(1).parse(id);
  return duplicateWorkflowRecord(value, actorId);
}
