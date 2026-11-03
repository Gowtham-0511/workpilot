import { z } from "zod";

export const normalizeTaskName = (name: string) => name.normalize("NFKC").trim().replace(/\s+/gu, " ");
export const taskNameKey = (name: string) => normalizeTaskName(name).toLowerCase();

export const taskSchema = z.object({
  id: z.string().min(1).optional(),
  name: z.string().transform(normalizeTaskName).pipe(z.string().min(1, "Enter a task name.").max(120)),
  description: z.string().trim().max(1000),
  billingType: z.enum(["BILLABLE", "NON_BILLABLE"]),
  isDefault: z.boolean(),
  isActive: z.boolean(),
});
export type TaskInput = z.input<typeof taskSchema>;
export type TaskOption = { id: string; name: string; description: string | null; billingType: "BILLABLE" | "NON_BILLABLE"; isDefault: boolean; isActive: boolean };

export const projectTaskSchema = z.object({
  taskIds: z.array(z.string().min(1)).max(500).default([]),
  includeDefaultTasks: z.boolean().default(false),
});

export function resolveTaskIds(selected: readonly string[], defaults: readonly string[], includeDefaults: boolean): string[] {
  return [...new Set([...selected, ...(includeDefaults ? defaults : [])])];
}
