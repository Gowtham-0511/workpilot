import type { Prisma } from "../../generated/prisma";
import { assignOwnedProjectTask, readDefaultTasks, readTaskCatalog, replaceProjectTasks, saveTaskRecord } from "./repository";
import { z } from "zod";
import { projectTaskSchema, resolveTaskIds, taskSchema } from "./rules";

export const loadTaskCatalog = (activeOnly = false) => readTaskCatalog(activeOnly);
export const saveTask = (input: unknown, userId: string) => saveTaskRecord(taskSchema.parse(input), userId);

export async function syncProjectTasks(tx: Prisma.TransactionClient, projectId: string, input: unknown, isNew: boolean, userId: string) {
  const value = projectTaskSchema.parse(input);
  const defaults = isNew && value.includeDefaultTasks
    ? await readDefaultTasks(tx) : [];
  const ids = resolveTaskIds(value.taskIds, defaults.map((task) => task.id), isNew && value.includeDefaultTasks);
  await replaceProjectTasks(tx, projectId, ids, userId);
}

export function assignDeliveryProjectTask(input: unknown, userId: string) {
  const value = z.object({ projectId: z.string().min(1), taskId: z.string().min(1) }).parse(input);
  return assignOwnedProjectTask(value.projectId, value.taskId, userId);
}
