import type { CustomFieldsForm } from "../custom-fields";
import { z } from "zod";
import { END_BEFORE_START, endsBeforeStart } from "../finance/projectResourcing";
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

/**
 * Rules shared by the project form and the save action. A manager left
 * `undefined` on an existing project means "keep the current one", which is how
 * the Activate/Deactivate button saves; a cleared one is rejected.
 */
export function projectSaveIssue(project: {
  id?: string;
  startDate: string;
  endDate?: string | null;
  projectManagerId?: string | null;
  deliveryManagerId?: string | null;
}): { path: "endDate" | "projectManagerId" | "deliveryManagerId"; message: string } | null {
  const isMissing = (managerId: string | null | undefined) =>
    managerId === undefined ? !project.id : !managerId;
  if (endsBeforeStart(project.startDate, project.endDate || null)) return { path: "endDate", message: `${END_BEFORE_START}.` };
  if (isMissing(project.projectManagerId)) return { path: "projectManagerId", message: "Select a Project Manager." };
  if (isMissing(project.deliveryManagerId)) return { path: "deliveryManagerId", message: "Select a Delivery Manager." };
  return null;
}

export function normalizeProjectName(name: string): string {
  return name.trim().replace(/\s+/g, " ");
}

export function projectNameKey(name: string): string {
  return normalizeProjectName(name).toLowerCase();
}

const identityKey = (value: string) => projectNameKey(value);

export function duplicateProjectCodeIssue(
  project: { id?: string; projectCode: string },
  existing: readonly { id: string; projectCode: string }[]
): string | null {
  const others = existing.filter((other) => other.id !== project.id);
  const sameCode = others.find(
    (other) => identityKey(other.projectCode) === identityKey(project.projectCode)
  );
  return sameCode ? `Project code '${sameCode.projectCode}' already exists.` : null;
}

export function duplicateProjectNameIssue(
  project: { id?: string; name: string },
  existing: readonly { id: string; projectCode: string; name: string }[]
): string | null {
  const key = projectNameKey(project.name);
  if (!key) return null;
  const others = existing.filter((other) => other.id !== project.id);
  const sameName = others.find((other) => projectNameKey(other.name) === key);
  return sameName
    ? `This name is already used by project ${sameName.projectCode} – ${sameName.name}.`
    : null;
}

/**
 * Project codes and names are unique across all clients, including inactive
 * projects. Letter case and extra spaces do not make a value different.
 */
export function duplicateProjectIssue(
  project: { id?: string; projectCode: string; name: string },
  existing: readonly { id: string; projectCode: string; name: string }[]
): string | null {
  return (
    duplicateProjectCodeIssue(project, existing) ??
    duplicateProjectNameIssue(project, existing)
  );
}

export const projectFormSchema = z.object({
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
  projectManagerId: z.string().optional().nullable(),
  deliveryManagerId: z.string().optional().nullable(),
  billingModelId: billingModelIdSchema,
  startDate: z.string().min(1, "Start date is required"),
  endDate: z.string().optional(),
  status: z.enum(PROJECT_STATUSES),
  isActive: z.boolean(),
  taskIds: z.array(z.string()).optional(),
  includeDefaultTasks: z.boolean().optional(),
}).superRefine((project, ctx) => {
  const issue = projectSaveIssue(project);
  if (issue) ctx.addIssue({ code: "custom", path: [issue.path], message: issue.message });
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

export const ELIGIBLE_MANAGER_ROLE_NAMES = ["Approver", "Admin"] as const;
export const EMPTY_ELIGIBLE_MANAGERS_MESSAGE =
  "No eligible managers – turn on Can Manage Projects in User Management";
export const INELIGIBLE_MANAGER_ERROR_MESSAGE =
  "Selected manager must be an active user with Can Manage Projects turned on, or the Approver or Admin role.";

export function hasEligibleManagerRole(
  userRoles: readonly {
    isActive?: boolean;
    role: { name: string; isActive?: boolean };
  }[]
): boolean {
  return userRoles.some(
    (assignment) =>
      assignment.isActive !== false &&
      assignment.role.isActive !== false &&
      ELIGIBLE_MANAGER_ROLE_NAMES.some(
        (allowed) =>
          allowed.toLowerCase() === assignment.role.name.trim().toLowerCase()
      )
  );
}

/** "Can Manage Projects" on the employee profile, or an Approver/Admin role, makes someone eligible. */
export function canBeProjectManager(user: {
  canManageProjects: boolean;
  userRoles: Parameters<typeof hasEligibleManagerRole>[0];
}): boolean {
  return user.canManageProjects || hasEligibleManagerRole(user.userRoles);
}

export interface EnrichedProjectDM {
  id: string;
  displayName: string;
  email: string;
}

export interface EligibleManagerOption {
  id: string;
  displayName: string;
  email?: string;
  isEligibleManager?: boolean;
}

export interface ProjectLeaderOption extends EnrichedProjectDM {
  isEligibleManager: boolean;
}

/**
 * People to offer as PM/DM: backend-filtered eligible managers sorted by name,
 * plus the project's current holder marked `(not eligible)` if they are no
 * longer eligible, so existing assignments remain visible when editing.
 */
export function managerOptions<T extends EligibleManagerOption>(
  eligibleManagers: readonly T[],
  currentManager?: { id: string; displayName: string; email?: string } | null
): (EligibleManagerOption & { isEligibleManager: boolean })[] {
  const options: (EligibleManagerOption & { isEligibleManager: boolean })[] =
    eligibleManagers
      .filter((person) => person.isEligibleManager !== false)
      .map((person) => ({ ...person, isEligibleManager: true }));

  if (
    currentManager &&
    !options.some((person) => person.id === currentManager.id)
  ) {
    options.push({
      id: currentManager.id,
      displayName: currentManager.displayName,
      email: currentManager.email,
      isEligibleManager: false,
    });
  }

  return options.sort((a, b) => a.displayName.localeCompare(b.displayName));
}

export function formatManagerOptionLabel(manager: EligibleManagerOption): string {
  const base = manager.email
    ? `${manager.displayName} (${manager.email})`
    : manager.displayName;
  return manager.isEligibleManager === false
    ? `${base} (not eligible)`
    : base;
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
