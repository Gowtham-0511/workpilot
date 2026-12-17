import { loadWorkflowCatalog } from "../workflows/service";
import { readCustomFields } from "../custom-fields";
import { loadTaskCatalog } from "@/lib/tasks/service";
import type { TaskOption } from "@/lib/tasks/rules";
import { loadBillingModelOptions } from "../billing-models/service";
import {
  buildBillingModelBreakdown,
  type BillingModelOption,
} from "../billing-models/rules";
import {
  findProjectsWithFullRelations,
  findActiveClientsForProjects,
  findPotentialDeliveryManagers,
  findPotentialProjectLeads,
} from "./repository";
import type {
  EnrichedProject,
  ProjectPortfolioMetrics,
  EnrichedProjectClient,
  EnrichedProjectDM,
  ProjectLeaderOption,
} from "./rules";

export function computeProjectPortfolioMetrics(
  projects: EnrichedProject[],
  billingModels: BillingModelOption[]
): ProjectPortfolioMetrics {
  const totalProjects = projects.length;
  const activeProjects = projects.filter((p) => p.isActive).length;

  const statusBreakdown = {
    active: projects.filter((p) => p.status === "ACTIVE").length,
    planning: projects.filter((p) => p.status === "PLANNING").length,
    draft: projects.filter((p) => p.status === "DRAFT").length,
    onHold: projects.filter((p) => p.status === "ON_HOLD").length,
    completed: projects.filter((p) => p.status === "COMPLETED").length,
    cancelled: projects.filter((p) => p.status === "CANCELLED").length,
  };

  const billingModelBreakdown = buildBillingModelBreakdown(billingModels, projects);

  const totalStaffedMembers = projects.reduce(
    (acc, p) => acc + (p.members?.length || 0),
    0
  );
  const projectsWithDeliveryManagerCount = projects.filter(
    (p) => !!p.deliveryManagerId
  ).length;
  const totalTasksMapped = projects.reduce(
    (acc, p) => acc + (p.projectActivities?.length || 0),
    0
  );
  const activeClientsCount = new Set(projects.map((p) => p.clientId)).size;

  return {
    totalProjects,
    activeProjects,
    statusBreakdown,
    billingModelBreakdown,
    totalStaffedMembers,
    projectsWithDeliveryManagerCount,
    totalTasksMapped,
    activeClientsCount,
  };
}

export async function loadProjectsWorkspaceData() {
  const [rawProjects, clients, tasks, rawDeliveryManagers, leadCandidates, workflowCatalog, billingModels] = await Promise.all([
    findProjectsWithFullRelations(),
    findActiveClientsForProjects(),
    loadTaskCatalog(),
    findPotentialDeliveryManagers(),
    findPotentialProjectLeads(),
    loadWorkflowCatalog(),
    loadBillingModelOptions(),
  ]);
  const deliveryManagers: ProjectLeaderOption[] = rawDeliveryManagers.map((manager) => ({
    ...manager,
    isEligibleManager: true,
  }));

  const serializedProjects: EnrichedProject[] = rawProjects.map((p) => ({
    id: p.id,
    projectCode: p.projectCode,
    approvalWorkflowId: p.approvalWorkflowId,
    customFields: readCustomFields(p.customFields),
    name: p.name,
    description: p.description,
    clientId: p.clientId,
    offshoreLeadId: p.offshoreLeadId,
    onsiteLeadId: p.onsiteLeadId,
    projectManagerId: p.projectManagerId,
    projectManager: p.projectManager,
    deliveryManagerId: p.deliveryManagerId,
    billingModelId: p.billingModelId,
    billingModel: p.billingModel,
    startDate: p.startDate.toISOString(),
    endDate: p.endDate ? p.endDate.toISOString() : null,
    status: p.status,
    isActive: p.isActive,
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
    client: {
      id: p.client.id,
      name: p.client.name,
      clientCode: p.client.clientCode,
      currency: p.client.currency,
    },
    deliveryManager: p.deliveryManager
      ? {
          id: p.deliveryManager.id,
          displayName: p.deliveryManager.displayName,
          email: p.deliveryManager.email,
        }
      : null,
    members: p.members.map((m) => ({
      id: m.id,
      userId: m.userId,
      projectRoleId: m.projectRoleId,
      isActive: m.isActive,
      user: {
        id: m.user.id,
        displayName: m.user.displayName,
        email: m.user.email,
      },
      projectRole: {
        id: m.projectRole.id,
        name: m.projectRole.name,
      },
    })),
    projectActivities: p.projectActivities.map((pa) => ({
      id: pa.id,
      taskId: pa.taskId,
      isActive: pa.isActive,
      task: pa.task
        ? {
            id: pa.task.id,
            name: pa.task.name,
            billingType: pa.task.billingType,
            isDefault: pa.task.isDefault,
          }
        : null,
    })),
    _count: {
      members: p._count.members,
      projectActivities: p._count.projectActivities,
      timesheetEntries: p._count.timesheetEntries,
      invoices: p._count.invoices,
    },
  }));

  const metrics = computeProjectPortfolioMetrics(serializedProjects, billingModels);

  return {
    projects: serializedProjects,
    workflowOptions: workflowCatalog.filter(workflow => workflow.isActive),
    billingModels,
    clients: clients as EnrichedProjectClient[],
    tasks: tasks as TaskOption[],
    deliveryManagers,
    leadCandidates: leadCandidates satisfies EnrichedProjectDM[],
    metrics,
  };
}


export { saveProjectCustomFields } from "./custom-fields-service";

export {
  auditProjectLeadChanges,
  ProjectManagerValidationError,
  validateProjectLeads,
  validateProjectManagers,
} from "./repository";
