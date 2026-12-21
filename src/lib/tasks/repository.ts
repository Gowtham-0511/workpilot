import { prisma } from "../prisma";
import type { Prisma } from "../../generated/prisma";
import { taskNameKey, type TaskInput, type TaskCatalogMetrics } from "./rules";
import { visibleToEmployeeWhere } from "./grantRules";

export function readTaskCatalog(activeOnly = false) {
  return prisma.task.findMany({ where: activeOnly ? { isActive: true } : {}, orderBy: { name: "asc" } });
}

export function readEnrichedTaskCatalog(activeOnly = false) {
  return prisma.task.findMany({
    where: activeOnly ? { isActive: true } : {},
    include: {
      _count: {
        select: {
          projectActivities: true,
        },
      },
      projectActivities: {
        where: { isActive: true, isProjectWide: true },
        select: {
          id: true,
          projectId: true,
          project: {
            select: {
              id: true,
              name: true,
              projectCode: true,
              status: true,
            },
          },
        },
        take: 20,
      },
    },
    orderBy: { name: "asc" },
  });
}

export async function readTaskCatalogMetrics(): Promise<TaskCatalogMetrics> {
  const [
    totalTasks,
    activeTasks,
    billableTasks,
    defaultTasks,
    totalProjectAssignments,
    activeProjectsCount,
    projectsWithTasksCount,
    loggedHoursAgg,
    billableHoursAgg,
    auditEventsCount,
  ] = await Promise.all([
    prisma.task.count(),
    prisma.task.count({ where: { isActive: true } }),
    prisma.task.count({ where: { billingType: "BILLABLE" } }),
    prisma.task.count({ where: { isDefault: true } }),
    prisma.projectActivity.count({ where: { isActive: true, isProjectWide: true, taskId: { not: null } } }),
    prisma.project.count({ where: { isActive: true } }),
    prisma.project.count({
      where: {
        isActive: true,
        projectActivities: { some: { taskId: { not: null }, isActive: true, isProjectWide: true } },
      },
    }),
    prisma.timesheetEntry.aggregate({
      where: { projectActivity: { taskId: { not: null } }, isActive: true },
      _sum: { hours: true },
    }),
    prisma.timesheetEntry.aggregate({
      where: {
        projectActivity: { taskId: { not: null } },
        billingType: "BILLABLE",
        isActive: true,
      },
      _sum: { hours: true },
    }),
    prisma.auditLog.count({ where: { entity: "Task" } }),
  ]);

  const totalHours = loggedHoursAgg._sum.hours ? Number(loggedHoursAgg._sum.hours) : 0;
  const billableHours = billableHoursAgg._sum.hours ? Number(billableHoursAgg._sum.hours) : 0;
  const nonBillableHours = Math.max(0, totalHours - billableHours);

  return {
    totalTasks,
    activeTasks,
    inactiveTasks: Math.max(0, totalTasks - activeTasks),
    billableTasks,
    nonBillableTasks: Math.max(0, totalTasks - billableTasks),
    defaultTasks,
    totalProjectAssignments,
    activeProjectsCount,
    projectsWithTasksCount,
    totalLoggedHours: totalHours,
    billableLoggedHours: billableHours,
    nonBillableLoggedHours: nonBillableHours,
    auditEventsCount,
  };
}

export async function toggleTaskActiveRecord(taskId: string, userId: string) {
  return prisma.$transaction(async (tx) => {
    const old = await tx.task.findUniqueOrThrow({ where: { id: taskId } });
    const task = await tx.task.update({
      where: { id: taskId },
      data: { isActive: !old.isActive },
    });
    await tx.auditLog.create({
      data: {
        userId,
        entity: "Task",
        entityId: task.id,
        action: "UPDATE",
        oldValue: { isActive: old.isActive },
        newValue: { isActive: task.isActive },
      },
    });
    return task;
  });
}

export async function toggleTaskDefaultRecord(taskId: string, userId: string) {
  return prisma.$transaction(async (tx) => {
    const old = await tx.task.findUniqueOrThrow({ where: { id: taskId } });
    const task = await tx.task.update({
      where: { id: taskId },
      data: { isDefault: !old.isDefault },
    });
    await tx.auditLog.create({
      data: {
        userId,
        entity: "Task",
        entityId: task.id,
        action: "UPDATE",
        oldValue: { isDefault: old.isDefault },
        newValue: { isDefault: task.isDefault },
      },
    });
    return task;
  });
}

export async function deleteTaskOrDeactivateRecord(taskId: string, userId: string) {
  return prisma.$transaction(async (tx) => {
    const old = await tx.task.findUniqueOrThrow({
      where: { id: taskId },
      include: {
        _count: {
          select: { projectActivities: true },
        },
      },
    });

    if (old._count.projectActivities > 0) {
      const task = await tx.task.update({
        where: { id: taskId },
        data: { isActive: false },
      });
      await tx.auditLog.create({
        data: {
          userId,
          entity: "Task",
          entityId: task.id,
          action: "UPDATE",
          oldValue: { isActive: old.isActive },
          newValue: { isActive: false, reason: "Deactivated due to existing project assignments" },
        },
      });
      return { action: "DEACTIVATED" as const, task };
    }

    await tx.task.delete({ where: { id: taskId } });
    await tx.auditLog.create({
      data: {
        userId,
        entity: "Task",
        entityId: taskId,
        action: "DELETE",
        oldValue: { name: old.name, billingType: old.billingType },
      },
    });
    return { action: "DELETED" as const, task: old };
  });
}

export async function saveTaskRecord(value: TaskInput, userId: string) {
  return prisma.$transaction(async (tx) => {
    const old = value.id ? await tx.task.findUniqueOrThrow({ where: { id: value.id } }) : null;
    const data = { name: value.name, nameKey: taskNameKey(value.name), description: value.description || null, billingType: value.billingType, isDefault: value.isDefault, isActive: value.isActive };
    const task = value.id
      ? await tx.task.update({ where: { id: value.id }, data })
      : await tx.task.create({ data });
    // Compatibility display fields; task identity and defaults live only in Task.
    await tx.projectActivity.updateMany({ where: { taskId: task.id }, data: { name: task.name, description: task.description } });
    await tx.auditLog.create({ data: { userId, entity: "Task", entityId: task.id, action: old ? "UPDATE" : "CREATE", oldValue: old ? { name: old.name, billingType: old.billingType, isDefault: old.isDefault, isActive: old.isActive } : undefined, newValue: data } });
    return task;
  });
}

export async function assignTask(tx: Prisma.TransactionClient, projectId: string, taskId: string) {
  const task = await tx.task.findFirst({ where: { id: taskId, isActive: true } });
  if (!task) throw new Error("A selected task is no longer active. Refresh and select again.");
  return tx.projectActivity.upsert({
    where: { projectId_taskId: { projectId, taskId } },
    create: { projectId, taskId, name: task.name, description: task.description },
    update: { isActive: true, isProjectWide: true, name: task.name, description: task.description },
  });
}

export async function assignOwnedProjectTask(projectId: string, taskId: string, userId: string) {
  return prisma.$transaction(async (tx) => {
    const project = await tx.project.findFirst({ where: { id: projectId, deliveryManagerId: userId, isActive: true } });
    if (!project) throw new Error("You can only assign tasks to projects you manage.");
    const activity = await assignTask(tx, projectId, taskId);
    await tx.auditLog.create({ data: { userId, entity: "ProjectTasks", entityId: projectId, action: "ASSIGN", newValue: { taskId } } });
    return activity;
  });
}

export function readDefaultTasks(tx: Prisma.TransactionClient) {
  return tx.task.findMany({ where: { isActive: true, isDefault: true }, select: { id: true } });
}

export async function replaceProjectTasks(tx: Prisma.TransactionClient, projectId: string, taskIds: string[], userId: string) {
  const previous = await tx.projectActivity.findMany({
    where: { projectId, isActive: true, isProjectWide: true },
    select: { id: true, taskId: true, _count: { select: { employeeGrants: { where: { isActive: true } } } } },
  });
  if (previous.some((item) => !item.taskId)) throw new Error("Existing project tasks need upgrading before assignments can be edited. Contact your administrator.");
  const keep = new Set(taskIds);
  for (const item of previous) {
    if (keep.has(item.taskId!)) continue;
    // Employees with an individual grant keep the task; everyone else loses it.
    const stillGranted = item._count.employeeGrants > 0;
    await tx.projectActivity.update({ where: { id: item.id }, data: stillGranted ? { isProjectWide: false } : { isActive: false } });
  }
  for (const taskId of taskIds) {
    if (!previous.some((item) => item.taskId === taskId)) await assignTask(tx, projectId, taskId);
  }
  await tx.auditLog.create({ data: { userId, entity: "ProjectTasks", entityId: projectId, action: "UPDATE", oldValue: { taskIds: previous.map((item) => item.taskId) }, newValue: { taskIds } } });
}

export async function validateTaskAssignments(tx: Prisma.TransactionClient, employeeId: string, entries: readonly { projectId: string; projectActivityId: string; hours: number; billingType: "BILLABLE" | "NON_BILLABLE" }[]) {
  const used = entries.filter((entry) => entry.hours > 0);
  const activities = await tx.projectActivity.findMany({
    where: {
      id: { in: used.map((entry) => entry.projectActivityId) },
      isActive: true,
      AND: [{ OR: [{ taskId: null }, { task: { isActive: true } }] }, visibleToEmployeeWhere(employeeId)],
    },
    select: { id: true, projectId: true, task: { select: { billingType: true } } },
  });
  const projectByActivity = new Map(activities.map((activity) => [activity.id, activity.projectId]));
  if (used.some((entry) => projectByActivity.get(entry.projectActivityId) !== entry.projectId)) {
    throw new Error("A selected task is inactive, does not belong to its project, or is not assigned to you. Refresh and select an available task.");
  }
  const billingByActivity = new Map(activities.map((activity) => [activity.id, activity.task?.billingType ?? "BILLABLE"]));
  if (used.some((entry) => entry.billingType !== billingByActivity.get(entry.projectActivityId))) {
    throw new Error("Billing type must match the selected task. Refresh and save the timesheet again.");
  }
}
