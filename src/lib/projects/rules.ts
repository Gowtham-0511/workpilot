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

export const projectFormSchema = z.object({
  approvalWorkflowId: z.string().optional().nullable(),
  id: z.string().optional(),
  projectCode: z
    .string()
    .trim()
    .min(2, "Project code must be at least 2 characters")
    .toUpperCase(),
  name: z.string().trim().min(2, "Project name must be at least 2 characters"),
  description: z.string().optional(),
  clientId: z.string().min(1, "Client selection is required"),
  ...projectLeadFields,
  projectManagerId: z.string().optional().nullable(),
  deliveryManagerId: z.string().optional().nullable(),
  billingModelId: billingModelIdSchema,
  startDate: z.string().min(1, "Start date is required"),
  endDate: z.string().optional(),
  status: z.enum(PROJECT_STATUSES),
  isActive: z.boolean(),
  taskIds: z.array(z.string()).optional(),
  includeDefaultTasks: z.boolean().optional(),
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
