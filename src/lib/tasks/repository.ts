import { prisma } from "../prisma";
import type { Prisma } from "../../generated/prisma";
import { taskNameKey, type TaskInput } from "./rules";

export function readTaskCatalog(activeOnly = false) {
  return prisma.task.findMany({ where: activeOnly ? { isActive: true } : {}, orderBy: { name: "asc" } });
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
    update: { isActive: true, name: task.name, description: task.description },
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
  const previous = await tx.projectActivity.findMany({ where: { projectId, isActive: true }, select: { taskId: true } });
  if (previous.some((item) => !item.taskId)) throw new Error("Existing project tasks need upgrading before assignments can be edited. Contact your administrator.");
  await tx.projectActivity.updateMany({ where: { projectId, isActive: true }, data: { isActive: false } });
  for (const taskId of taskIds) {
    if (previous.some((item) => item.taskId === taskId)) {
      await tx.projectActivity.update({ where: { projectId_taskId: { projectId, taskId } }, data: { isActive: true } });
    } else {
      await assignTask(tx, projectId, taskId);
    }
  }
  await tx.auditLog.create({ data: { userId, entity: "ProjectTasks", entityId: projectId, action: "UPDATE", oldValue: { taskIds: previous.map((item) => item.taskId) }, newValue: { taskIds } } });
}

export async function validateTaskAssignments(tx: Prisma.TransactionClient, entries: readonly { projectId: string; projectActivityId: string; hours: number; billingType: "BILLABLE" | "NON_BILLABLE" }[]) {
  const used = entries.filter((entry) => entry.hours > 0);
  const activities = await tx.projectActivity.findMany({
    where: { id: { in: used.map((entry) => entry.projectActivityId) }, isActive: true, OR: [{ taskId: null }, { task: { isActive: true } }] },
    select: { id: true, projectId: true, task: { select: { billingType: true } } },
  });
  const projectByActivity = new Map(activities.map((activity) => [activity.id, activity.projectId]));
  if (used.some((entry) => projectByActivity.get(entry.projectActivityId) !== entry.projectId)) {
    throw new Error("A selected task is inactive or does not belong to its project. Refresh and select an available task.");
  }
  const billingByActivity = new Map(activities.map((activity) => [activity.id, activity.task?.billingType ?? "BILLABLE"]));
  if (used.some((entry) => entry.billingType !== billingByActivity.get(entry.projectActivityId))) {
    throw new Error("Billing type must match the selected task. Refresh and save the timesheet again.");
  }
}
