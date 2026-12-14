import { z } from "zod";

export const approverChoices = [
  "PROJECT_MANAGER",
  "DELIVERY_MANAGER",
  "EITHER_MANAGER",
  "BOTH_MANAGERS",
  "SEQUENTIAL",
  "PARALLEL",
] as const;

export type ApproverChoice = (typeof approverChoices)[number];

export function usesCustomApprovers(choice: unknown): choice is "SEQUENTIAL" | "PARALLEL" {
  return choice === "SEQUENTIAL" || choice === "PARALLEL";
}

export const approverLabels: Record<ApproverChoice, string> = {
  PROJECT_MANAGER: "Project Manager only",
  DELIVERY_MANAGER: "Delivery Manager only",
  EITHER_MANAGER: "Either Project Manager or Delivery Manager",
  BOTH_MANAGERS: "Both Project Manager and Delivery Manager",
  SEQUENTIAL: "Ordered approval levels",
  PARALLEL: "Parallel approval (everyone must approve)",
};

export const approverShortLabels: Record<ApproverChoice, string> = {
  PROJECT_MANAGER: "PM Only",
  DELIVERY_MANAGER: "DM Only",
  EITHER_MANAGER: "PM or DM",
  BOTH_MANAGERS: "PM & DM (Both)",
  SEQUENTIAL: "Ordered levels",
  PARALLEL: "Parallel approval",
};

export const approvalLevelLabels = {
  ONSITE_LEAD: "On-site Lead",
  OFFSHORE_LEAD: "Offshore Lead",
  PROJECT_MANAGER: "Project Manager",
  DELIVERY_MANAGER: "Delivery Manager",
  REPORTING_MANAGER: "Reporting Manager",
};

const approvalLevelSchema = z.union([
  z.enum(Object.keys(approvalLevelLabels) as [keyof typeof approvalLevelLabels, ...(keyof typeof approvalLevelLabels)[]]),
  z.string().regex(/^user:[a-zA-Z0-9_-]+$/),
]);

/** Who is submitting the timesheet, as seen from the project they logged time on. */
export const submitterRoles = [
  "TEAM_MEMBER",
  "PROJECT_MANAGER",
  "DELIVERY_MANAGER",
  "OFFSHORE_LEAD",
  "ONSITE_LEAD",
] as const;
export type SubmitterRole = (typeof submitterRoles)[number];

/** Roles whose own timesheets can be given a dedicated route inside a country rule. */
export const routableSubmitterRoles = [
  "PROJECT_MANAGER",
  "DELIVERY_MANAGER",
  "OFFSHORE_LEAD",
  "ONSITE_LEAD",
] as const satisfies readonly SubmitterRole[];
export type RoutableSubmitterRole = (typeof routableSubmitterRoles)[number];

export const submitterRoleLabels: Record<SubmitterRole, string> = {
  TEAM_MEMBER: "Team Member",
  PROJECT_MANAGER: "Project Manager",
  DELIVERY_MANAGER: "Delivery Manager",
  OFFSHORE_LEAD: "Offshore Lead",
  ONSITE_LEAD: "On-site Lead",
};

/** What happens to a role's own timesheet when no dedicated route is configured. */
export const defaultRoleRouteLabels: Record<RoutableSubmitterRole, string> = {
  PROJECT_MANAGER: "Reporting Manager",
  DELIVERY_MANAGER: "Project Manager (else Reporting Manager)",
  OFFSHORE_LEAD: "Same as Team Members",
  ONSITE_LEAD: "Same as Team Members",
};

export const routeModes = ["ANY", "ALL", "SEQUENTIAL"] as const;
export type RouteMode = (typeof routeModes)[number];

export const routeModeLabels: Record<RouteMode, string> = {
  ANY: "Any one of them approves",
  ALL: "Everyone approves (parallel)",
  SEQUENTIAL: "In order, one after another",
};

export const roleRouteSchema = z
  .object({
    mode: z.enum(routeModes),
    levels: z.array(approvalLevelSchema).min(1, "Choose at least one approver.").max(10),
  })
  .refine((route) => new Set(route.levels).size === route.levels.length, {
    message: "Choose each approver only once.",
    path: ["levels"],
  });
export type RoleRoute = z.infer<typeof roleRouteSchema>;

const roleRoutesSchema = z.object({
  PROJECT_MANAGER: roleRouteSchema.optional(),
  DELIVERY_MANAGER: roleRouteSchema.optional(),
  OFFSHORE_LEAD: roleRouteSchema.optional(),
  ONSITE_LEAD: roleRouteSchema.optional(),
});

export const countryRulesSchema = z
  .array(
    z.object({
      countryCode: z
        .string()
        .trim()
        .toUpperCase()
        .regex(/^(\*|[A-Z]{2})$/, "Choose a country or All other countries."),
      approver: z.enum(approverChoices),
      // Retained so previously published versions still parse. Role routes
      // (or the Delivery Manager default) now decide this, so it is ignored.
      deliveryManagerToProjectManager: z.boolean().optional(),
      levels: z.array(approvalLevelSchema).max(10).optional(),
      roleRoutes: roleRoutesSchema.optional(),
    })
  )
  .min(1)
  .max(50)
  .superRefine((rules, ctx) => {
    const seen = new Set<string>();
    rules.forEach((rule, index) => {
      if (seen.has(rule.countryCode))
        ctx.addIssue({
          code: "custom",
          path: [index, "countryCode"],
          message: "Each country can appear only once.",
        });
      seen.add(rule.countryCode);
      if (usesCustomApprovers(rule.approver) && !rule.levels?.length) {
        ctx.addIssue({ code: "custom", path: [index, "levels"], message: "Select at least one approver." });
      }
      if (usesCustomApprovers(rule.approver) && rule.levels && new Set(rule.levels).size !== rule.levels.length) {
        ctx.addIssue({ code: "custom", path: [index, "levels"], message: "Choose each approver only once." });
      }
    });
    if (!seen.has("*"))
      ctx.addIssue({
        code: "custom",
        message: "Include an All other countries rule.",
      });
  });

export const workflowSchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(2, "Workflow name must be at least 2 characters").max(100),
  description: z.string().trim().max(500),
  rules: countryRulesSchema,
  expectedVersion: z.number().int().min(0),
});

export type WorkflowInput = z.infer<typeof workflowSchema>;
export type CountryRules = z.infer<typeof countryRulesSchema>;
export type WorkflowOption = {
  id: string;
  name: string;
  description?: string;
  version: number;
  rules: CountryRules;
};
export type WorkflowRecord = WorkflowOption & {
  description: string;
  isActive: boolean;
};

export interface WorkflowVersionSummary {
  id: string;
  version: number;
  rules: CountryRules;
  createdAt: string;
}

export interface WorkflowProjectSummary {
  id: string;
  name: string;
  projectCode: string;
}

export interface EnrichedWorkflowRecord extends WorkflowRecord {
  createdAt: string;
  updatedAt: string;
  projectCount: number;
  allocationCount: number;
  versionsCount: number;
  allVersions: WorkflowVersionSummary[];
  activeProjectsPreview: WorkflowProjectSummary[];
}

export interface WorkflowTelemetryMetrics {
  totalWorkflows: number;
  activeWorkflows: number;
  inactiveWorkflows: number;
  totalPublishedVersions: number;
  boundActiveProjects: number;
  boundActiveAllocations: number;
  countriesCoveredCount: number;
  totalActiveCountriesCount: number;
  approverBreakdown: {
    pmOnly: number;
    dmOnly: number;
    eitherManager: number;
    bothManagers: number;
  };
}

export const routeSchema = z.object({
  approverIds: z.array(z.string()).min(1),
  mode: z.enum(["ANY", "ALL", "SEQUENTIAL"]),
  countryCode: z.string(),
  workflowName: z.string(),
  version: z.number().int(),
});

export type ApprovalRoute = z.infer<typeof routeSchema>;

export function findCountryRule(rules: CountryRules, countryCode: string) {
  return rules.find(rule => rule.countryCode === countryCode.trim().toUpperCase()) ??
    rules.find(rule => rule.countryCode === "*");
}

export const workflowTemplates: {
  name: string;
  description: string;
  rules: CountryRules;
}[] = [
  {
    name: "Country-based project approvals",
    description:
      "India: either manager. Other countries: Project Manager only.",
    rules: [
      { countryCode: "IN", approver: "EITHER_MANAGER" },
      { countryCode: "*", approver: "PROJECT_MANAGER" },
    ],
  },
  {
    name: "Project Manager approval",
    description: "Project Manager approval for team members in every country.",
    rules: [{ countryCode: "*", approver: "PROJECT_MANAGER" }],
  },
  {
    name: "Either manager approval",
    description:
      "Either project leader can approve team member entries in every country.",
    rules: [{ countryCode: "*", approver: "EITHER_MANAGER" }],
  },
  {
    name: "Dual-Signoff Governance (Both PM & DM)",
    description:
      "High compliance dual sign-off: both Project Manager and Delivery Manager must approve.",
    rules: [{ countryCode: "*", approver: "BOTH_MANAGERS" }],
  },
  {
    name: "Global Tri-Tier Matrix",
    description:
      "IN: Either manager; US/UK: Project Manager only; All other countries: Both managers.",
    rules: [
      { countryCode: "IN", approver: "EITHER_MANAGER" },
      { countryCode: "US", approver: "PROJECT_MANAGER" },
      { countryCode: "GB", approver: "PROJECT_MANAGER" },
      { countryCode: "*", approver: "BOTH_MANAGERS" },
    ],
  },
];
