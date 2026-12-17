import { z } from "zod";

const percentage = z
  .number()
  .gt(0, "Allocation must be greater than 0%")
  .max(100, "Allocation cannot exceed 100%");

const isDate = (v: string) => !Number.isNaN(Date.parse(v));

// Empty or missing means "no end date of its own".
const optionalEndDate = z
  .union([z.string().refine(isDate, "Invalid end date"), z.literal("")])
  .nullable()
  .optional()
  .transform((v) => (v ? v : null));

const END_BEFORE_START = "End date cannot be before the start date";

export const assignDeliveryManagerSchema = z.object({
  projectId: z.string().min(1, "projectId is required"),
  deliveryManagerId: z.string().min(1, "deliveryManagerId is required"),
});

export const addProjectMemberSchema = z.object({
  approvalWorkflowId: z.string().min(1).nullable().optional(),
  projectId: z.string().min(1, "projectId is required"),
  userId: z.string().min(1, "userId is required"),
  projectRoleId: z.string().min(1, "projectRoleId is required"),
  startDate: z
    .string()
    .refine((v) => !Number.isNaN(Date.parse(v)), "Invalid start date"),
  endDate: optionalEndDate,
  allocationPercentage: percentage,
}).refine(
  (d) => !d.endDate || Date.parse(d.endDate) >= Date.parse(d.startDate),
  { message: END_BEFORE_START, path: ["endDate"] }
);

export const setMemberAllocationSchema = z.object({
  allocationId: z.string().min(1, "allocationId is required"),
  allocationPercentage: percentage,
});

export const setMemberEndDateSchema = z.object({
  allocationId: z.string().min(1, "allocationId is required"),
  endDate: optionalEndDate,
});

/** True when an end date is set and falls before the start date. */
export function endsBeforeStart(startDate: Date | string, endDate: Date | string | null): boolean {
  if (!endDate) return false;
  return new Date(endDate).getTime() < new Date(startDate).getTime();
}

export { END_BEFORE_START };

/** "YYYY-MM-DD" for a stored date, or null. Dates are stored as UTC midnight. */
export function toDateOnly(value: Date | null | undefined): string | null {
  return value ? value.toISOString().slice(0, 10) : null;
}

export const removeProjectMemberSchema = z.object({
  allocationId: z.string().min(1, "allocationId is required"),
});

export type AssignDeliveryManagerInput = z.infer<
  typeof assignDeliveryManagerSchema
>;
export type AddProjectMemberInput = z.infer<typeof addProjectMemberSchema>;
export type SetMemberAllocationInput = z.infer<typeof setMemberAllocationSchema>;
export type SetMemberEndDateInput = z.infer<typeof setMemberEndDateSchema>;
export type RemoveProjectMemberInput = z.infer<
  typeof removeProjectMemberSchema
>;
