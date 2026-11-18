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

export const countryRulesSchema = z
  .array(
    z.object({
      countryCode: z
        .string()
        .trim()
        .toUpperCase()
        .regex(/^(\*|[A-Z]{2})$/, "Choose a country or All other countries."),
      approver: z.enum(approverChoices),
      deliveryManagerToProjectManager: z.boolean().optional(),
      levels: z.array(approvalLevelSchema).max(10).optional(),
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

function findCountryRule(rules: CountryRules, countryCode: string) {
  return rules.find(rule => rule.countryCode === countryCode.trim().toUpperCase()) ??
    rules.find(rule => rule.countryCode === "*");
}

export function resolveWorkflowRoute(
  employeeId: string,
  countryCode: string,
  project: {
    offshoreLeadId?: string | null;
    onsiteLeadId?: string | null;
    projectManagerId: string | null;
    deliveryManagerId: string | null;
  },
  reportingManagerId: string | null,
  rules: CountryRules
): Pick<ApprovalRoute, "approverIds" | "mode"> {
  const rule = findCountryRule(rules, countryCode);
  if (rule?.deliveryManagerToProjectManager && employeeId === project.deliveryManagerId) {
    if (!project.projectManagerId || project.projectManagerId === employeeId) {
      throw new Error("Assign a different Project Manager before submitting the Delivery Manager's timesheet.");
    }
    return { approverIds: [project.projectManagerId], mode: "ANY" };
  }
  if (rule && usesCustomApprovers(rule.approver)) {
    const managers = {
      OFFSHORE_LEAD: project.offshoreLeadId,
      ONSITE_LEAD: project.onsiteLeadId,
      PROJECT_MANAGER: project.projectManagerId,
      DELIVERY_MANAGER: project.deliveryManagerId,
      REPORTING_MANAGER: reportingManagerId,
    };
    const ids = (rule.levels ?? []).map((level, index) => {
      const id = level.startsWith("user:") ? level.slice(5) : managers[level as keyof typeof managers];
      if (!id) throw new Error(`Assign an approver for level ${index + 1} before submission.`);
      if (id === employeeId) throw new Error(`Level ${index + 1} would require self-approval. Ask Finance to update the workflow.`);
      return id;
    });
    if (new Set(ids).size !== ids.length) throw new Error("Two approver selections resolve to the same person. Ask Finance to update the workflow.");
    return { approverIds: ids, mode: rule.approver === "SEQUENTIAL" ? "SEQUENTIAL" : "ALL" };
  }
  if (employeeId === project.projectManagerId) {
    if (!reportingManagerId || reportingManagerId === employeeId)
      throw new Error(
        "Assign a reporting manager before submitting the Project Manager's timesheet."
      );
    return { approverIds: [reportingManagerId], mode: "ANY" };
  }
  if (employeeId === project.deliveryManagerId) {
    if (!project.projectManagerId || project.projectManagerId === employeeId) {
      if (!reportingManagerId || reportingManagerId === employeeId)
        throw new Error(
          "Assign a Project Manager or reporting manager before submitting this timesheet."
        );
      return { approverIds: [reportingManagerId], mode: "ANY" };
    }
    return { approverIds: [project.projectManagerId], mode: "ANY" };
  }
  if (!rule) throw new Error("The workflow has no matching country rule.");
  const ids =
    rule.approver === "PROJECT_MANAGER"
      ? [project.projectManagerId]
      : rule.approver === "DELIVERY_MANAGER"
        ? [project.deliveryManagerId]
        : [project.projectManagerId, project.deliveryManagerId];
  if (ids.some((id) => !id || id === employeeId))
    throw new Error(
      "Assign the managers required by this workflow before submission."
    );
  return {
    approverIds: [...new Set(ids.filter((id): id is string => !!id))],
    mode: rule.approver === "BOTH_MANAGERS" ? "ALL" : "ANY",
  };
}

export interface RouteSimulationContext {
  employeeRole: "TEAM_MEMBER" | "DELIVERY_MANAGER" | "PROJECT_MANAGER";
  employeeCountryCode: string;
  hasOffshoreLead?: boolean;
  hasOnsiteLead?: boolean;
  hasProjectManager: boolean;
  hasDeliveryManager: boolean;
  hasReportingManager: boolean;
  isProjectManagerSelf?: boolean;
  isDeliveryManagerSelf?: boolean;
  rules: CountryRules;
}

export interface RouteSimulationResult {
  status: "SUCCESS" | "BLOCKED";
  ruleMatched: {
    countryCode: string;
    approver: ApproverChoice;
    levels?: string[];
  } | null;
  effectiveRole: string;
  resolvedMode: ApprovalRoute["mode"] | null;
  requiredApprovers: string[];
  explanation: string;
  blockReason?: string;
  selfApprovalSafeguardActive: boolean;
}

export function simulateWorkflowRoute(
  ctx: RouteSimulationContext
): RouteSimulationResult {
  const normCountry = ctx.employeeCountryCode.trim().toUpperCase();
  const customRule = findCountryRule(ctx.rules, normCountry);
  if (customRule?.deliveryManagerToProjectManager && ctx.employeeRole === "DELIVERY_MANAGER") {
    const result = {
      ruleMatched: { countryCode: customRule.countryCode, approver: "PROJECT_MANAGER" as const },
      effectiveRole: "Delivery Manager",
      selfApprovalSafeguardActive: true,
    };
    try {
      const route = resolveWorkflowRoute("delivery-manager", normCountry, {
        deliveryManagerId: "delivery-manager",
        projectManagerId: ctx.hasProjectManager && !ctx.isProjectManagerSelf ? "project-manager" : null,
      }, null, ctx.rules);
      return {
        ...result,
        status: "SUCCESS",
        resolvedMode: route.mode,
        requiredApprovers: ["Project Manager"],
        explanation: "The selected country rule routes the Delivery Manager’s own timesheet directly to the Project Manager.",
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to resolve the Delivery Manager override.";
      return { ...result, status: "BLOCKED", resolvedMode: null, requiredApprovers: [], explanation: message };
    }
  }
  if (customRule && usesCustomApprovers(customRule.approver)) {
    const employeeId = ctx.employeeRole === "TEAM_MEMBER" ? "employee" : ctx.employeeRole;
    const result = {
      ruleMatched: customRule,
      effectiveRole: ctx.employeeRole,
      selfApprovalSafeguardActive: true,
    };
    try {
      const route = resolveWorkflowRoute(employeeId, normCountry, {
        offshoreLeadId: ctx.hasOffshoreLead ? "OFFSHORE_LEAD" : null,
        onsiteLeadId: ctx.hasOnsiteLead ? "ONSITE_LEAD" : null,
        projectManagerId: ctx.hasProjectManager ? "PROJECT_MANAGER" : null,
        deliveryManagerId: ctx.hasDeliveryManager ? "DELIVERY_MANAGER" : null,
      }, ctx.hasReportingManager ? "REPORTING_MANAGER" : null, ctx.rules);
      return {
        ...result,
        status: "SUCCESS",
        resolvedMode: route.mode,
        requiredApprovers: (customRule.levels ?? []).map(level => approvalLevelLabels[level as keyof typeof approvalLevelLabels] ?? "Named approver"),
        explanation: route.mode === "SEQUENTIAL"
          ? "Each level opens after the preceding level approves."
          : "All selected approvers can act immediately. Everyone must approve.",
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to resolve approval levels.";
      return { ...result, status: "BLOCKED", resolvedMode: null, requiredApprovers: [], explanation: message };
    }
  }

  // 1. Project Manager Submissions
  if (ctx.employeeRole === "PROJECT_MANAGER") {
    if (!ctx.hasReportingManager) {
      return {
        status: "BLOCKED",
        ruleMatched: null,
        effectiveRole: "Project Manager",
        resolvedMode: null,
        requiredApprovers: [],
        explanation:
          "Project Managers cannot approve their own timesheets. Route requires an assigned reporting manager.",
        blockReason:
          "Assign a valid reporting manager to the Project Manager before submitting this timesheet.",
        selfApprovalSafeguardActive: true,
      };
    }
    return {
      status: "SUCCESS",
      ruleMatched: null,
      effectiveRole: "Project Manager",
      resolvedMode: "ANY",
      requiredApprovers: ["Reporting Manager"],
      explanation:
        "Project Manager's timesheet bypasses country rules and routes directly to their assigned Reporting Manager.",
      selfApprovalSafeguardActive: true,
    };
  }

  // 2. Delivery Manager Submissions
  if (ctx.employeeRole === "DELIVERY_MANAGER") {
    if (ctx.hasProjectManager && !ctx.isProjectManagerSelf) {
      return {
        status: "SUCCESS",
        ruleMatched: null,
        effectiveRole: "Delivery Manager",
        resolvedMode: "ANY",
        requiredApprovers: ["Project Manager"],
        explanation:
          "Delivery Manager's timesheet bypasses country rules and routes directly to the assigned Project Manager.",
        selfApprovalSafeguardActive: true,
      };
    }
    if (ctx.hasReportingManager) {
      return {
        status: "SUCCESS",
        ruleMatched: null,
        effectiveRole: "Delivery Manager",
        resolvedMode: "ANY",
        requiredApprovers: ["Reporting Manager"],
        explanation:
          "No independent Project Manager found; Delivery Manager routes to their assigned Reporting Manager.",
        selfApprovalSafeguardActive: true,
      };
    }
    return {
      status: "BLOCKED",
      ruleMatched: null,
      effectiveRole: "Delivery Manager",
      resolvedMode: null,
      requiredApprovers: [],
      explanation:
        "Delivery Manager requires either an independent Project Manager or a Reporting Manager.",
      blockReason:
        "Assign an independent Project Manager or reporting manager before submission.",
      selfApprovalSafeguardActive: true,
    };
  }

  // 3. Regular Team Member
  const rule =
    ctx.rules.find((r) => r.countryCode === normCountry) ??
    ctx.rules.find((r) => r.countryCode === "*");

  if (!rule) {
    return {
      status: "BLOCKED",
      ruleMatched: null,
      effectiveRole: "Team Member",
      resolvedMode: null,
      requiredApprovers: [],
      explanation: "No matching country rule found in this workflow.",
      blockReason: "Add an 'All other countries (*)' fallback rule.",
      selfApprovalSafeguardActive: false,
    };
  }

  const isFallback = rule.countryCode === "*";
  const ruleDesc = isFallback
    ? `Fallback rule applied: All other countries (*)`
    : `Specific country rule applied: ${normCountry}`;

  if (rule.approver === "PROJECT_MANAGER") {
    if (!ctx.hasProjectManager || ctx.isProjectManagerSelf) {
      return {
        status: "BLOCKED",
        ruleMatched: rule,
        effectiveRole: "Team Member",
        resolvedMode: null,
        requiredApprovers: ["Project Manager"],
        explanation: `${ruleDesc} requires Project Manager approval, but no valid PM is assigned.`,
        blockReason: "Assign a Project Manager to the project.",
        selfApprovalSafeguardActive: Boolean(ctx.isProjectManagerSelf),
      };
    }
    return {
      status: "SUCCESS",
      ruleMatched: rule,
      effectiveRole: "Team Member",
      resolvedMode: "ANY",
      requiredApprovers: ["Project Manager"],
      explanation: `${ruleDesc} → Requires approval from the Project Manager only.`,
      selfApprovalSafeguardActive: false,
    };
  }

  if (rule.approver === "DELIVERY_MANAGER") {
    if (!ctx.hasDeliveryManager || ctx.isDeliveryManagerSelf) {
      return {
        status: "BLOCKED",
        ruleMatched: rule,
        effectiveRole: "Team Member",
        resolvedMode: null,
        requiredApprovers: ["Delivery Manager"],
        explanation: `${ruleDesc} requires Delivery Manager approval, but no valid DM is assigned.`,
        blockReason: "Assign a Delivery Manager to the project.",
        selfApprovalSafeguardActive: Boolean(ctx.isDeliveryManagerSelf),
      };
    }
    return {
      status: "SUCCESS",
      ruleMatched: rule,
      effectiveRole: "Team Member",
      resolvedMode: "ANY",
      requiredApprovers: ["Delivery Manager"],
      explanation: `${ruleDesc} → Requires approval from the Delivery Manager only.`,
      selfApprovalSafeguardActive: false,
    };
  }

  if (rule.approver === "EITHER_MANAGER") {
    const available = [];
    if (ctx.hasProjectManager && !ctx.isProjectManagerSelf) available.push("Project Manager");
    if (ctx.hasDeliveryManager && !ctx.isDeliveryManagerSelf) available.push("Delivery Manager");

    if (available.length === 0) {
      return {
        status: "BLOCKED",
        ruleMatched: rule,
        effectiveRole: "Team Member",
        resolvedMode: null,
        requiredApprovers: ["Project Manager or Delivery Manager"],
        explanation: `${ruleDesc} allows either manager to approve, but neither is assigned.`,
        blockReason: "Assign at least one manager (PM or DM) to the project.",
        selfApprovalSafeguardActive: Boolean(ctx.isProjectManagerSelf || ctx.isDeliveryManagerSelf),
      };
    }
    return {
      status: "SUCCESS",
      ruleMatched: rule,
      effectiveRole: "Team Member",
      resolvedMode: "ANY",
      requiredApprovers: available,
      explanation: `${ruleDesc} → Either ${available.join(" or ")} can approve.`,
      selfApprovalSafeguardActive: false,
    };
  }

  // BOTH_MANAGERS
  const hasPm = ctx.hasProjectManager && !ctx.isProjectManagerSelf;
  const hasDm = ctx.hasDeliveryManager && !ctx.isDeliveryManagerSelf;

  if (!hasPm || !hasDm) {
    const missing = [];
    if (!hasPm) missing.push("Project Manager");
    if (!hasDm) missing.push("Delivery Manager");
    return {
      status: "BLOCKED",
      ruleMatched: rule,
      effectiveRole: "Team Member",
      resolvedMode: null,
      requiredApprovers: ["Project Manager and Delivery Manager"],
      explanation: `${ruleDesc} enforces dual-signoff from BOTH managers, but ${missing.join(" and ")} is missing.`,
      blockReason: `Assign ${missing.join(" and ")} before submission.`,
      selfApprovalSafeguardActive: Boolean(ctx.isProjectManagerSelf || ctx.isDeliveryManagerSelf),
    };
  }

  return {
    status: "SUCCESS",
    ruleMatched: rule,
    effectiveRole: "Team Member",
    resolvedMode: "ALL",
    requiredApprovers: ["Project Manager", "Delivery Manager"],
    explanation: `${ruleDesc} → Strict dual sign-off: BOTH Project Manager AND Delivery Manager must approve.`,
    selfApprovalSafeguardActive: false,
  };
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
