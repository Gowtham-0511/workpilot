import type { BillingBehaviorType } from "@/lib/billing-models/rules";

/** Badge colors follow the system behavior, so finance-defined models stay visually consistent. */
const BEHAVIOR_BADGES: Record<BillingBehaviorType, string> = {
  HOURLY: "bg-sky-500/10 text-sky-600 ring-1 ring-inset ring-sky-500/20 dark:text-sky-400",
  FIXED: "bg-amber-500/10 text-amber-600 ring-1 ring-inset ring-amber-500/20 dark:text-amber-400",
  NON_BILLABLE:
    "bg-violet-500/10 text-violet-600 ring-1 ring-inset ring-violet-500/20 dark:text-violet-400",
};

export function billingModelBadgeClass(behavior: BillingBehaviorType): string {
  return BEHAVIOR_BADGES[behavior];
}

/** Label for a select option, flagging inactive models kept on an existing record. */
export function billingModelOptionLabel(model: { name: string; isActive: boolean }): string {
  return model.isActive ? model.name : `${model.name} (inactive)`;
}
