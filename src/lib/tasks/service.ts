import type { Prisma } from "../../generated/prisma";
import {
  assignOwnedProjectTask,
  deleteTaskOrDeactivateRecord,
  readDefaultTasks,
  readEnrichedTaskCatalog,
  readTaskCatalog,
  readTaskCatalogMetrics,
  replaceProjectTasks,
  saveTaskRecord,
  toggleTaskActiveRecord,
  toggleTaskDefaultRecord,
} from "./repository";
import { z } from "zod";
import { projectTaskSchema, resolveTaskIds, taskSchema } from "./rules";

export const loadTaskCatalog = (activeOnly = false) => readTaskCatalog(activeOnly);
export const loadEnrichedTaskCatalog = (activeOnly = false) => readEnrichedTaskCatalog(activeOnly);
export const loadTaskCatalogMetrics = () => readTaskCatalogMetrics();
export const saveTask = (input: unknown, userId: string) => saveTaskRecord(taskSchema.parse(input), userId);
export const toggleTaskActiveService = (taskId: string, userId: string) => toggleTaskActiveRecord(taskId, userId);
export const toggleTaskDefaultService = (taskId: string, userId: string) => toggleTaskDefaultRecord(taskId, userId);
export const deleteTaskOrDeactivateService = (taskId: string, userId: string) => deleteTaskOrDeactivateRecord(taskId, userId);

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
