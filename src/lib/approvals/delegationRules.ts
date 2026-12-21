import { z } from "zod";

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a valid date")
  .refine((value) => !Number.isNaN(Date.parse(`${value}T00:00:00Z`)), "Choose a valid date");

/**
 * A request to hand one's approvals to a colleague for a date range.
 * Dates are calendar days (YYYY-MM-DD); the range includes both ends.
 */
export const delegationSchema = z
  .object({
    delegatorId: z.string().min(1),
    delegateeId: z.string().min(1, "Select a colleague to delegate to"),
    fromDate: isoDate,
    toDate: isoDate,
  })
  .superRefine((value, context) => {
    if (value.delegateeId === value.delegatorId) {
      context.addIssue({ code: "custom", path: ["delegateeId"], message: "You can't delegate approvals to yourself" });
    }
    if (value.toDate < value.fromDate) {
      context.addIssue({ code: "custom", path: ["toDate"], message: "To Date must be on or after From Date" });
    }
  });

export type DelegationInput = z.infer<typeof delegationSchema>;

/** The stored window: from the start of the first day to the end of the last day (UTC). */
export function delegationWindow(input: Pick<DelegationInput, "fromDate" | "toDate">) {
  return {
    fromDate: new Date(`${input.fromDate}T00:00:00.000Z`),
    toDate: new Date(`${input.toDate}T23:59:59.999Z`),
  };
}

/** True when two inclusive ranges share at least one moment. */
export function rangesOverlap(a: { fromDate: Date; toDate: Date }, b: { fromDate: Date; toDate: Date }) {
  return a.fromDate <= b.toDate && b.fromDate <= a.toDate;
}
