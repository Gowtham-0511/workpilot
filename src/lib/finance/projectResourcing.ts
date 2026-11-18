import { z } from "zod";

const percentage = z
  .number()
  .gt(0, "Allocation must be greater than 0%")
  .max(100, "Allocation cannot exceed 100%");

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
  allocationPercentage: percentage,
});

export const setMemberAllocationSchema = z.object({
  allocationId: z.string().min(1, "allocationId is required"),
  allocationPercentage: percentage,
});

export const removeProjectMemberSchema = z.object({
  allocationId: z.string().min(1, "allocationId is required"),
});

export type AssignDeliveryManagerInput = z.infer<
  typeof assignDeliveryManagerSchema
>;
export type AddProjectMemberInput = z.infer<typeof addProjectMemberSchema>;
export type SetMemberAllocationInput = z.infer<typeof setMemberAllocationSchema>;
export type RemoveProjectMemberInput = z.infer<
  typeof removeProjectMemberSchema
>;
