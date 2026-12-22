import type { Prisma } from "../../generated/prisma";
import type { CustomFieldsForm } from "../custom-fields";
import { prisma } from "../prisma";
import {
  ELIGIBLE_MANAGER_ROLE_NAMES,
  canBeProjectManager,
  INELIGIBLE_MANAGER_ERROR_MESSAGE,
} from "./rules";

export class ProjectManagerValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ProjectManagerValidationError";
  }
}

/** Query form of `canBeProjectManager`; keep the two in step. */
export const eligibleManagerUserWhere: Prisma.UserWhereInput = {
  isActive: true,
  status: { notIn: ["INACTIVE", "TERMINATED"] },
  OR: [
    { canManageProjects: true },
    {
      userRoles: {
        some: {
          isActive: true,
          role: {
            isActive: true,
            name: {
              in: [...ELIGIBLE_MANAGER_ROLE_NAMES],
              mode: "insensitive",
            },
          },
        },
      },
    },
  ],
};

export function activeProjectLeadershipScope(employeeId: string): Prisma.ProjectWhereInput {
  return {
    isActive: true,
    OR: [{ projectManagerId: employeeId }, { deliveryManagerId: employeeId }],
  };
}

export async function findActiveProjectsLedBy(employeeId: string) {
  return prisma.project.findMany({
    where: activeProjectLeadershipScope(employeeId),
    include: { client: true, deliveryManager: true },
  });
}

export async function findProjectsWithFullRelations() {
  return prisma.project.findMany({
    include: {
      client: {
        select: {
          id: true,
          name: true,
          clientCode: true,
          currency: true,
        },
      },
      billingModel: {
        select: { id: true, code: true, name: true, behavior: true, isActive: true },
      },
      projectManager: { select: { id: true, displayName: true, email: true } },
      deliveryManager: {
        select: {
          id: true,
          displayName: true,
          email: true,
        },
      },
      projectActivities: {
        where: { isActive: true, isProjectWide: true },
        include: {
          task: {
            select: {
              id: true,
              name: true,
              billingType: true,
              isDefault: true,
            },
          },
        },
      },
      members: {
        where: { isActive: true },
        include: {
          user: {
            select: {
              id: true,
              displayName: true,
              email: true,
            },
          },
          projectRole: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      },
      _count: {
        select: {
          members: true,
          projectActivities: true,
          timesheetEntries: true,
          invoices: true,
        },
      },
    },
    orderBy: {
      projectCode: "asc",
    },
  });
}

export async function findActiveClientsForProjects() {
  return prisma.client.findMany({
    where: { isActive: true },
    select: {
      id: true,
      name: true,
      clientCode: true,
      currency: true,
      billingModelId: true,
    },
    orderBy: { name: "asc" },
  });
}

export async function findPotentialDeliveryManagers() {
  return prisma.user.findMany({
    where: eligibleManagerUserWhere,
    select: {
      id: true,
      displayName: true,
      email: true,
    },
    orderBy: { displayName: "asc" },
  });
}

export async function findPotentialProjectLeads() {
  return prisma.user.findMany({
    where: { isActive: true, status: { notIn: ["INACTIVE", "TERMINATED"] } },
    select: {
      id: true,
      displayName: true,
      email: true,
    },
    orderBy: { displayName: "asc" },
  });
}


export async function replaceProjectCustomFields(tx: Prisma.TransactionClient, projectId: string, fields: CustomFieldsForm["customFields"], userId: string) {
  const old = await tx.project.findUniqueOrThrow({ where: { id: projectId }, select: { customFields: true } });
  await tx.project.update({ where: { id: projectId }, data: { customFields: fields } });
  await tx.auditLog.create({ data: { userId, entity: "ProjectCustomFields", entityId: projectId, action: "UPDATE", oldValue: { customFields: old.customFields }, newValue: { customFields: fields } } });
}

type ProjectLeads = { offshoreLeadId: string | null; onsiteLeadId: string | null };

export async function auditProjectLeadChanges(
  tx: Prisma.TransactionClient,
  actorId: string,
  project: ProjectLeads & { id: string },
  previous: ProjectLeads | null,
) {
  const oldValue = { offshoreLeadId: previous?.offshoreLeadId ?? null, onsiteLeadId: previous?.onsiteLeadId ?? null };
  const newValue = { offshoreLeadId: project.offshoreLeadId, onsiteLeadId: project.onsiteLeadId };
  if (oldValue.offshoreLeadId === newValue.offshoreLeadId && oldValue.onsiteLeadId === newValue.onsiteLeadId) return;
  await tx.auditLog.create({
    data: { userId: actorId, entity: "Project", entityId: project.id, action: "UPDATE_PROJECT_LEADS", oldValue, newValue },
  });
}

export async function validateProjectLeads(...leadIds: (string | null | undefined)[]) {
  const ids = [...new Set(leadIds.filter((id): id is string => Boolean(id)))];
  if (!ids.length) return;
  const count = await prisma.user.count({
    where: { id: { in: ids }, isActive: true, status: { notIn: ["INACTIVE", "TERMINATED"] } },
  });
  if (count !== ids.length) throw new Error("Select active users for the project leads.");
}

type ProjectManagers = { projectManagerId?: string | null; deliveryManagerId?: string | null };

/** Checks newly chosen managers only, so a project can always keep the ones it has. */
export async function validateProjectManagers(next: ProjectManagers, current: ProjectManagers | null) {
  const ids = [...new Set([
    next.projectManagerId !== current?.projectManagerId ? next.projectManagerId : null,
    next.deliveryManagerId !== current?.deliveryManagerId ? next.deliveryManagerId : null,
  ].filter((id): id is string => !!id))];
  if (!ids.length) return;
  const users = await prisma.user.findMany({
    where: { id: { in: ids }, isActive: true, status: { notIn: ["INACTIVE", "TERMINATED"] } },
    select: {
      displayName: true,
      canManageProjects: true,
      userRoles: {
        where: { isActive: true, role: { isActive: true } },
        select: {
          isActive: true,
          role: { select: { name: true, isActive: true } },
        },
      },
    },
  });
  if (users.length !== ids.length) {
    throw new ProjectManagerValidationError(INELIGIBLE_MANAGER_ERROR_MESSAGE);
  }
  const notAllowed = users.find((user) => !canBeProjectManager(user));
  if (notAllowed) {
    throw new ProjectManagerValidationError(
      `${notAllowed.displayName} is not eligible to be a Project Manager or Delivery Manager. Turn on Can Manage Projects in their employee profile first.`
    );
  }
}
