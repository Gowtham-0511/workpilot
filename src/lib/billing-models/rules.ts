import { z } from "zod";

/** System-owned invoicing behaviors. Mirrors the Prisma `BillingBehavior` enum. */
export const BILLING_BEHAVIORS = ["HOURLY", "FIXED", "NON_BILLABLE"] as const;

export type BillingBehaviorType = (typeof BILLING_BEHAVIORS)[number];

export const BILLING_BEHAVIOR_LABELS: Record<BillingBehaviorType, string> = {
  HOURLY: "Hourly (approved hours × rate)",
  FIXED: "Fixed (contract amount / milestones)",
  NON_BILLABLE: "Non-billable (never invoiced)",
};

export const BILLING_BEHAVIOR_SHORT_LABELS: Record<BillingBehaviorType, string> = {
  HOURLY: "Hourly",
  FIXED: "Fixed",
  NON_BILLABLE: "Non-billable",
};

/** A business-rule violation whose message is safe to show to the user. */
export class BillingModelRuleError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BillingModelRuleError";
  }
}

export const billingModelSchema = z.object({
  id: z.string().min(1).optional(),
  code: z
    .string()
    .trim()
    .toUpperCase()
    .min(2, "Code must be at least 2 characters.")
    .max(50, "Code must be at most 50 characters.")
    .regex(/^[A-Z0-9_]+$/, "Code may only contain letters, numbers and underscores."),
  name: z.string().trim().min(2, "Name must be at least 2 characters.").max(100),
  description: z.string().trim().max(500).optional(),
  behavior: z.enum(BILLING_BEHAVIORS, { message: "Select a billing behavior." }),
  sortOrder: z.number().int().min(0).max(9999),
  isActive: z.boolean(),
});

export type BillingModelInput = z.infer<typeof billingModelSchema>;

/** Reference to a billing model on a client or project form. */
export const billingModelIdSchema = z.string().min(1, "Contractual billing mode is required.");

export interface BillingModelOption {
  id: string;
  code: string;
  name: string;
  behavior: BillingBehaviorType;
  isActive: boolean;
}

export interface EnrichedBillingModel extends BillingModelOption {
  description: string | null;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
  clientCount: number;
  projectCount: number;
}

export interface BillingModelSnapshot {
  code: string;
  behavior: BillingBehaviorType;
  isActive: boolean;
  usageCount: number;
}

/**
 * Integrity rules for editing a billing model. Pure so it can be unit tested.
 * - The code is a stable identifier for reports and exports and cannot change.
 * - The behavior drives invoicing, so it is locked once clients or projects use the model.
 * - At least one billing model must stay active so new clients and projects can be created.
 */
export function assertBillingModelChange(
  existing: BillingModelSnapshot | null,
  next: BillingModelInput,
  otherActiveCount: number
): void {
  if (existing && existing.code !== next.code) {
    throw new BillingModelRuleError("Billing model code cannot be changed after creation.");
  }
  if (existing && existing.usageCount > 0 && existing.behavior !== next.behavior) {
    throw new BillingModelRuleError(
      `Billing behavior cannot be changed while ${existing.usageCount} client(s) or project(s) use this model. Create a new billing model instead.`
    );
  }
  if (!next.isActive && otherActiveCount === 0) {
    throw new BillingModelRuleError("At least one billing model must remain active.");
  }
}

/**
 * A client or project may only be given an active billing model, except that a
 * record may keep the (now inactive) model it already has.
 */
export function assertBillingModelAssignable(
  model: Pick<BillingModelOption, "id" | "isActive"> | null,
  currentBillingModelId: string | null
): void {
  if (!model) {
    throw new BillingModelRuleError("Selected contractual billing mode does not exist.");
  }
  if (!model.isActive && model.id !== currentBillingModelId) {
    throw new BillingModelRuleError("Selected contractual billing mode is inactive.");
  }
}

export function isInvoiceableBehavior(behavior: BillingBehaviorType): boolean {
  return behavior !== "NON_BILLABLE";
}

export interface BillingModelBreakdownItem {
  id: string;
  name: string;
  behavior: BillingBehaviorType;
  count: number;
}

/** Counts records per billing model, listing every model in use plus every active one. */
export function buildBillingModelBreakdown(
  models: BillingModelOption[],
  records: { billingModelId: string }[]
): BillingModelBreakdownItem[] {
  const counts = new Map<string, number>();
  for (const record of records) {
    counts.set(record.billingModelId, (counts.get(record.billingModelId) ?? 0) + 1);
  }
  return models
    .filter((model) => model.isActive || counts.has(model.id))
    .map((model) => ({
      id: model.id,
      name: model.name,
      behavior: model.behavior,
      count: counts.get(model.id) ?? 0,
    }));
}

/** Options for a form select: active models plus the record's current model if inactive. */
export function selectableBillingModels(
  models: BillingModelOption[],
  currentBillingModelId?: string | null
): BillingModelOption[] {
  return models.filter((model) => model.isActive || model.id === currentBillingModelId);
}
