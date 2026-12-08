import type { CustomFieldsForm } from "../custom-fields";
import { z } from "zod";
import {
  billingModelIdSchema,
  type BillingModelBreakdownItem,
  type BillingModelOption,
} from "../billing-models/rules";

export const PROJECT_STATUSES = [
  "DRAFT",
  "PLANNING",
  "ACTIVE",
  "ON_HOLD",
  "COMPLETED",
  "CANCELLED",
] as const;

export type ProjectStatusType = (typeof PROJECT_STATUSES)[number];

export const projectLeadFields = {
  offshoreLeadId: z.string().min(1).optional().nullable(),
  onsiteLeadId: z.string().min(1).optional().nullable(),
};

export const END_DATE_BEFORE_START_DATE_MESSAGE =
  "End date must be on or after start date.";
export const DUPLICATE_PROJECT_NAME_MESSAGE =
  "A project with this name already exists";
export const PROJECT_MANAGER_REQUIRED_MESSAGE =
  "Project Manager is required.";
export const DELIVERY_MANAGER_REQUIRED_MESSAGE =
  "Delivery Manager is required.";

export function normalizeProjectName(name: string): string {
  return name.normalize("NFKC").trim().replace(/\s+/gu, " ");
}

export function projectNameKey(name: string): string {
  return normalizeProjectName(name).toLowerCase();
}

export function findDuplicateProjectByName<
  T extends { id: string; name: string },
>(
  projects: readonly T[],
  name: string,
  excludeProjectId?: string | null
): T | undefined {
  const key = projectNameKey(name);
  if (!key) return undefined;
  return projects.find(
    (project) =>
      project.id !== excludeProjectId && projectNameKey(project.name) === key
  );
}

export function isEndDateOnOrAfterStartDate(
  startDate?: string | null,
  endDate?: string | null
): boolean {
  const end = endDate?.trim();
  const start = startDate?.trim();
  if (!end || !start) return true;
  const startMs = Date.parse(start);
  const endMs = Date.parse(end);
  if (Number.isNaN(startMs) || Number.isNaN(endMs)) return true;
  return endMs >= startMs;
}

export const projectFormSchema = z
  .object({
    approvalWorkflowId: z.string().optional().nullable(),
    id: z.string().optional(),
    projectCode: z
      .string()
      .trim()
      .min(2, "Project code must be at least 2 characters")
      .toUpperCase(),
    name: z
      .string()
      .transform(normalizeProjectName)
      .pipe(z.string().min(2, "Project name must be at least 2 characters")),
    description: z.string().optional(),
    clientId: z.string().min(1, "Client selection is required"),
    ...projectLeadFields,
    projectManagerId: z
      .string({ message: PROJECT_MANAGER_REQUIRED_MESSAGE })
      .trim()
      .min(1, PROJECT_MANAGER_REQUIRED_MESSAGE),
    deliveryManagerId: z
      .string({ message: DELIVERY_MANAGER_REQUIRED_MESSAGE })
      .trim()
      .min(1, DELIVERY_MANAGER_REQUIRED_MESSAGE),
    billingModelId: billingModelIdSchema,
    startDate: z.string().min(1, "Start date is required"),
    endDate: z.string().optional(),
    status: z.enum(PROJECT_STATUSES),
    isActive: z.boolean(),
    taskIds: z.array(z.string()).optional(),
    includeDefaultTasks: z.boolean().optional(),
  })
  .superRefine((value, ctx) => {
    if (!isEndDateOnOrAfterStartDate(value.startDate, value.endDate)) {
      ctx.addIssue({
        code: "custom",
        path: ["endDate"],
        message: END_DATE_BEFORE_START_DATE_MESSAGE,
      });
    }
  });

export type ProjectFormInput = z.infer<typeof projectFormSchema>;

export interface EnrichedProjectMember {
  id: string;
  userId: string;
  projectRoleId: string;
  isActive: boolean;
  user: {
    id: string;
    displayName: string;
    email: string;
  };
  projectRole: {
    id: string;
    name: string;
  };
}

export interface EnrichedProjectActivity {
  id: string;
  taskId: string | null;
  isActive: boolean;
  task?: {
    id: string;
    name: string;
    billingType: string;
    isDefault: boolean;
  } | null;
}

export interface EnrichedProjectClient {
  id: string;
  name: string;
  clientCode?: string;
  currency?: string;
  /** The client's default contractual billing mode, pre-selected for new projects. */
  billingModelId?: string;
}

export interface EnrichedProjectDM {
  id: string;
  displayName: string;
  email: string;
}

export interface EnrichedProject {
  approvalWorkflowId?: string | null;
  customFields?: CustomFieldsForm["customFields"];
  id: string;
  projectCode: string;
  name: string;
  description: string | null;
  clientId: string;
  offshoreLeadId?: string | null;
  onsiteLeadId?: string | null;
  projectManagerId?: string | null;
  projectManager?: EnrichedProjectDM | null;
  deliveryManagerId: string | null;
  billingModelId: string;
  billingModel: BillingModelOption;
  startDate: string;
  endDate: string | null;
  status: ProjectStatusType;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  client: EnrichedProjectClient;
  deliveryManager: EnrichedProjectDM | null;
  members: EnrichedProjectMember[];
  projectActivities: EnrichedProjectActivity[];
  _count: {
    members: number;
    projectActivities: number;
    timesheetEntries: number;
    invoices: number;
  };
}

export interface ProjectPortfolioMetrics {
  totalProjects: number;
  activeProjects: number;
  statusBreakdown: {
    active: number;
    planning: number;
    draft: number;
    onHold: number;
    completed: number;
    cancelled: number;
  };
  billingModelBreakdown: BillingModelBreakdownItem[];
  totalStaffedMembers: number;
  projectsWithDeliveryManagerCount: number;
  totalTasksMapped: number;
  activeClientsCount: number;
}
