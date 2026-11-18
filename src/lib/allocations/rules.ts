import { z } from "zod";

export const ALLOCATION_TABS = ["project", "employee"] as const;
export type AllocationTab = (typeof ALLOCATION_TABS)[number];

export const ALLOCATION_FILTERS = [
  "all",
  "needs-dm",
  "bench-available",
  "fully-allocated",
  "multi-project",
  "over-capacity",
] as const;

export type AllocationFilterOption = (typeof ALLOCATION_FILTERS)[number];

export const allocationPercentageSchema = z
  .number()
  .gt(0, "Allocation must be greater than 0%")
  .max(100, "Allocation cannot exceed 100%");

export const allocateMemberFormSchema = z.object({
  projectId: z.string().min(1, "Project is required"),
  userId: z.string().min(1, "Team member selection is required"),
  projectRoleId: z.string().min(1, "Project role is required"),
  approvalWorkflowId: z.string().min(1).nullable().optional(),
  startDate: z
    .string()
    .min(1, "Start date is required")
    .refine((v) => !Number.isNaN(Date.parse(v)), "Invalid start date"),
  allocationPercentage: allocationPercentageSchema,
});

export type AllocateMemberFormInput = z.infer<typeof allocateMemberFormSchema>;

export const customSplitRebalanceSchema = z.object({
  employeeId: z.string().min(1, "employeeId is required"),
  allocations: z.array(
    z.object({
      id: z.string().min(1, "allocation ID is required"),
      allocationPercentage: z
        .number()
        .gt(0, "Percentage must be greater than 0")
        .max(100, "Percentage cannot exceed 100"),
    })
  ),
});

export type CustomSplitRebalanceInput = z.infer<
  typeof customSplitRebalanceSchema
>;

export interface AllocationTelemetryMetrics {
  totalProjects: number;
  projectsWithDm: number;
  projectsNeedingDm: number;
  dmCoveragePercent: number;
  staffedProjectsCount: number;
  staffedCoveragePercent: number;
  totalAllocationsCount: number;
  totalUniqueStaffedMembers: number;
  multiProjectCount: number;
  singleProjectCount: number;
  totalWorkforce: number;
  fullBenchCount: number;
  fullyAllocatedCount: number;
  partiallyAllocatedCount: number;
  overCapacityCount: number;
  balancedCapacityPercent: number;
}

