import { prisma } from "../prisma";
import type { Prisma } from "../../generated/prisma";
import { countryRulesSchema, type WorkflowInput } from "./rules";

export function findActiveWorkflowApprovers(ids?: string[]) {
  return prisma.user.findMany({
    where: { id: ids ? { in: ids } : undefined, isActive: true, status: { notIn: ["INACTIVE", "TERMINATED"] } },
    select: { id: true, displayName: true, email: true },
    orderBy: [{ displayName: "asc" }, { email: "asc" }],
  });
}

export const readWorkflows = () =>
  prisma.projectApprovalWorkflow.findMany({
    include: { versions: { orderBy: { version: "desc" }, take: 1 } },
    orderBy: { name: "asc" },
  });

export async function findEnrichedWorkflows() {
  return prisma.projectApprovalWorkflow.findMany({
    include: {
      versions: {
        orderBy: { version: "desc" },
        select: {
          id: true,
          version: true,
          rules: true,
          createdAt: true,
        },
      },
      projects: {
        where: { isActive: true },
        select: {
          id: true,
          name: true,
          projectCode: true,
        },
        take: 6,
      },
      _count: {
        select: {
          projects: { where: { isActive: true } },
          allocations: { where: { isActive: true } },
          versions: true,
        },
      },
    },
    orderBy: [{ isActive: "desc" }, { name: "asc" }],
  });
}

export async function findActiveCountries() {
  return prisma.country.findMany({
    where: { isActive: true },
    select: {
      id: true,
      code: true,
      name: true,
      currency: true,
    },
    orderBy: { name: "asc" },
  });
}

export async function findSimulationProjects() {
  const now = new Date();
  return prisma.project.findMany({
    where: { isActive: true },
    select: {
      id: true,
      name: true,
      projectCode: true,
      approvalWorkflowId: true,
      offshoreLeadId: true,
      onsiteLeadId: true,
      projectManagerId: true,
      deliveryManagerId: true,
      allocations: {
        where: { isActive: true, startDate: { lte: now }, OR: [{ endDate: null }, { endDate: { gte: now } }] },
        select: { employeeId: true, approvalWorkflowId: true },
      },
    },
    orderBy: [{ projectCode: "asc" }],
    take: 200,
  });
}

/** People who can submit or approve in the simulator, with country and reporting manager. */
export async function findSimulationPeople(ids: string[]) {
  return prisma.user.findMany({
    where: { id: { in: ids } },
    select: {
      id: true,
      displayName: true,
      email: true,
      isActive: true,
      status: true,
      country: { select: { code: true } },
      employeeReporting: {
        where: { isActive: true },
        orderBy: { effectiveFrom: "desc" },
        take: 1,
        select: {
          managerId: true,
          manager: { select: { id: true, displayName: true, email: true, isActive: true, status: true } },
        },
      },
    },
  });
}

export async function duplicateWorkflowRecord(id: string, actorId: string) {
  return prisma.$transaction(
    async (tx) => {
      const source = await tx.projectApprovalWorkflow.findUniqueOrThrow({
        where: { id },
        include: { versions: { orderBy: { version: "desc" }, take: 1 } },
      });

      const latestVersion = source.versions[0];
      if (!latestVersion) {
        throw new Error("Cannot duplicate a workflow without published versions.");
      }

      const parsedRules = countryRulesSchema.parse(latestVersion.rules);

      // Generate a distinct name
      let copyName = `${source.name} (Copy)`;
      let counter = 1;
      while (await tx.projectApprovalWorkflow.count({ where: { name: copyName } })) {
        counter += 1;
        copyName = `${source.name} (Copy ${counter})`;
      }

      const duplicate = await tx.projectApprovalWorkflow.create({
        data: {
          name: copyName,
          description: source.description,
          isActive: true,
        },
      });

      const newVersion = await tx.approvalWorkflowVersion.create({
        data: {
          workflowId: duplicate.id,
          version: 1,
          rules: parsedRules,
        },
      });

      await tx.auditLog.create({
        data: {
          userId: actorId,
          entity: "ApprovalWorkflow",
          entityId: duplicate.id,
          action: "DUPLICATE",
          newValue: {
            sourceWorkflowId: source.id,
            version: newVersion.version,
            name: copyName,
            rules: parsedRules,
          },
        },
      });

      return duplicate;
    },
    { isolationLevel: "Serializable" }
  );
}

export async function publishWorkflowRecord(value: WorkflowInput, actorId: string) {
  return prisma.$transaction(
    async (tx) => {
      const countryCodes = value.rules
        .map((rule) => rule.countryCode)
        .filter((code) => code !== "*");
      const countries = await tx.country.count({
        where: { code: { in: countryCodes }, isActive: true },
      });
      if (countries !== countryCodes.length)
        throw new Error("Choose active employment countries for the workflow rules.");
      const old = value.id
        ? await tx.projectApprovalWorkflow.findUniqueOrThrow({
            where: { id: value.id },
            include: { versions: { orderBy: { version: "desc" }, take: 1 } },
          })
        : null;
      if (old && old.versions[0]?.version !== value.expectedVersion)
        throw new Error(
          "This workflow was changed by another user. Reload before publishing."
        );
      if (old && !old.isActive)
        throw new Error("Reactivate the workflow before publishing a new version.");
      const workflow = old
        ? await tx.projectApprovalWorkflow.update({
            where: { id: old.id },
            data: { name: value.name, description: value.description },
          })
        : await tx.projectApprovalWorkflow.create({
            data: { name: value.name, description: value.description },
          });
      const version = await tx.approvalWorkflowVersion.create({
        data: {
          workflowId: workflow.id,
          version: (old?.versions[0]?.version ?? 0) + 1,
          rules: value.rules,
        },
      });
      await tx.auditLog.create({
        data: {
          userId: actorId,
          entity: "ApprovalWorkflow",
          entityId: workflow.id,
          action: "PUBLISH",
          newValue: {
            version: version.version,
            name: value.name,
            rules: value.rules,
          },
        },
      });
      return workflow;
    },
    { isolationLevel: "Serializable" }
  );
}

export async function validateWorkflowSelection(
  id: string | null | undefined,
  tx: Prisma.TransactionClient = prisma
) {
  if (!id) return;
  const workflow = await tx.projectApprovalWorkflow.findUnique({
    where: { id },
    include: { versions: { take: 1 } },
  });
  if (!workflow?.isActive || !workflow.versions.length)
    throw new Error("Choose an active, published approval workflow.");
}

export async function setWorkflowAssignment(
  target: { projectId?: string; allocationId?: string },
  workflowId: string | null,
  actorId: string
) {
  return prisma.$transaction(
    async (tx) => {
      await validateWorkflowSelection(workflowId, tx);
      const old = target.allocationId
        ? await tx.employeeAllocation.findUniqueOrThrow({
            where: { id: target.allocationId },
          })
        : await tx.project.findUniqueOrThrow({ where: { id: target.projectId } });
      if (target.allocationId)
        await tx.employeeAllocation.update({
          where: { id: old.id },
          data: { approvalWorkflowId: workflowId },
        });
      else
        await tx.project.update({
          where: { id: old.id },
          data: { approvalWorkflowId: workflowId },
        });
      await tx.auditLog.create({
        data: {
          userId: actorId,
          entity: target.allocationId ? "AllocationWorkflow" : "ProjectWorkflow",
          entityId: old.id,
          action: "ASSIGN",
          oldValue: { workflowId: old.approvalWorkflowId },
          newValue: { workflowId },
        },
      });
    },
    { isolationLevel: "Serializable" }
  );
}

export async function setWorkflowActiveRecord(
  id: string,
  isActive: boolean,
  actorId: string
) {
  await prisma.$transaction(
    async (tx) => {
      if (!isActive) {
        const [projects, allocations] = await Promise.all([
          tx.project.count({ where: { approvalWorkflowId: id, isActive: true } }),
          tx.employeeAllocation.count({
            where: { approvalWorkflowId: id, isActive: true },
          }),
        ]);
        if (projects || allocations)
          throw new Error(
            "Reassign active projects and allocations before deactivating this workflow."
          );
      }
      await tx.projectApprovalWorkflow.update({
        where: { id },
        data: { isActive },
      });
      await tx.auditLog.create({
        data: {
          userId: actorId,
          entity: "ApprovalWorkflow",
          entityId: id,
          action: isActive ? "ACTIVATE" : "DEACTIVATE",
        },
      });
    },
    { isolationLevel: "Serializable" }
  );
}

export async function validateProjectWorkflowSelection(
  tx: Prisma.TransactionClient,
  projectId: string | undefined,
  selectedId: string | null | undefined
) {
  const current =
    projectId && selectedId === undefined
      ? await tx.project.findUniqueOrThrow({
          where: { id: projectId },
          select: { approvalWorkflowId: true },
        })
      : null;
  await validateWorkflowSelection(
    selectedId === undefined ? current?.approvalWorkflowId : selectedId,
    tx
  );
}
