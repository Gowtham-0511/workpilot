import { z } from "zod";

export const deactivationFormSchema = z.object({
  exitDate: z.iso.date("Choose a valid exit date."),
});

export const employeeStatusChangeSchema = z.discriminatedUnion("isActive", [
  z.object({ userId: z.string().min(1), isActive: z.literal(true) }),
  deactivationFormSchema.extend({ userId: z.string().min(1), isActive: z.literal(false) }),
]);

export type EmployeeStatusChange = z.infer<typeof employeeStatusChangeSchema>;

export const EMPLOYMENT_TYPES = [
  "FULL_TIME",
  "PART_TIME",
  "CONTRACT",
  "INTERN",
] as const;

export const EMPLOYEE_STATUSES = [
  "ACTIVE",
  "INACTIVE",
  "TERMINATED",
  "ON_LEAVE",
] as const;

export const employeeFormSchema = z.object({
  id: z.string().optional(),
  employeeCode: z
    .string()
    .trim()
    .min(2, "Employee code must be at least 2 characters")
    .max(50)
    .toUpperCase(),
  firstName: z.string().trim().min(1, "First name is required").max(100),
  lastName: z.string().trim().min(1, "Last name is required").max(100),
  displayName: z.string().trim().min(1, "Display name is required").max(150),
  email: z.string().trim().email("Valid work email address required").toLowerCase(),
  phone: z.string().trim().max(30).optional().nullable(),
  employmentType: z.enum(EMPLOYMENT_TYPES),
  status: z.enum(EMPLOYEE_STATUSES),
  joiningDate: z
    .string()
    .min(1, "Joining date is required")
    .refine((v) => !Number.isNaN(Date.parse(v)), "Invalid joining date"),
  exitDate: z
    .string()
    .optional()
    .nullable()
    .refine((v) => !v || !Number.isNaN(Date.parse(v)), "Invalid exit date"),
  isActive: z.boolean(),
  countryId: z.string().min(1, "Country is required"),
  departmentId: z.string().min(1, "Department is required"),
  designationId: z.string().min(1, "Designation is required"),
  roleIds: z.array(z.string()).default([]),
  managerId: z.string().optional().nullable(),
});

export type EmployeeFormInput = z.infer<typeof employeeFormSchema>;

export const bulkManagerAssignmentSchema = z.object({
  employeeIds: z.array(z.string()).min(1, "At least one employee must be selected"),
  managerId: z.string().nullable(),
});

export type BulkManagerAssignmentInput = z.infer<
  typeof bulkManagerAssignmentSchema
>;

export interface EnrichedCountry {
  id: string;
  code: string;
  name: string;
}

export interface EnrichedDepartment {
  id: string;
  code: string;
  name: string;
}

export interface EnrichedDesignation {
  id: string;
  name: string;
  level: number;
}

export interface EnrichedRole {
  id: string;
  name: string;
}

export interface EnrichedUser {
  id: string;
  employeeCode: string;
  firstName: string;
  lastName: string;
  displayName: string;
  email: string;
  phone: string | null;
  employmentType: string;
  status: string;
  joiningDate: string;
  exitDate: string | null;
  isActive: boolean;
  canManageProjects: boolean;
  countryId: string | null;
  country: EnrichedCountry | null;
  departmentId: string | null;
  department: EnrichedDepartment | null;
  designationId: string | null;
  designation: EnrichedDesignation | null;
  userRoles: { role: EnrichedRole }[];
  reportingManager: {
    id: string;
    displayName: string;
    employeeCode: string;
    email: string;
  } | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface UserTelemetryMetrics {
  totalHeadcount: number;
  activeCount: number;
  onLeaveCount: number;
  inactiveCount: number;
  activeRatePercent: number;
  countriesCount: number;
  departmentsCount: number;
  designationsCount: number;
  assignedManagerCount: number;
  unassignedManagerCount: number;
  managerCoveragePercent: number;
}


export const INTERN_CANNOT_MANAGE_PROJECTS = "Interns can't be marked as able to manage projects.";

/** Interns can never be chosen as Project or Delivery Manager (DF_0035). */
export function canManageProjectsIssue(employmentType: string, canManageProjects: boolean | undefined): string | null {
  return employmentType === "INTERN" && canManageProjects === true ? INTERN_CANNOT_MANAGE_PROJECTS : null;
}
