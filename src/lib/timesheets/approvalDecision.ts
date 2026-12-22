import type { ApprovalRoute } from "../workflows/rules";

export type ApprovalAction = "APPROVE" | "REJECT" | "RETURN";
type EntryStatus = "PENDING" | "APPROVED" | "REJECTED";

export interface EntryDecision {
  entryId: string;
  /** Approver whose pending request is completed; null when one decision settles the entry. */
  assignedApproverId: string | null;
  nextApproverId: string | null;
  status: EntryStatus;
}

interface DecidableEntry {
  id: string;
  approvals: readonly { approverId: string; status: string }[];
}

/** Works out what one approval action does to an entry, without touching the database. */
export function decideEntry(entry: DecidableEntry, route: ApprovalRoute | null, actorIds: readonly string[], action: ApprovalAction): EntryDecision {
  if (action !== "APPROVE") return { entryId: entry.id, assignedApproverId: null, nextApproverId: null, status: "REJECTED" };
  if (route?.mode !== "ALL" && route?.mode !== "SEQUENTIAL") return { entryId: entry.id, assignedApproverId: null, nextApproverId: null, status: "APPROVED" };

  const assigned = route.approverIds.find(id => actorIds.includes(id) && entry.approvals.some(request => request.approverId === id && request.status === "PENDING"));
  if (!assigned) throw new Error("This approval request has already been processed.");
  if (route.mode === "SEQUENTIAL") {
    const nextApproverId = route.approverIds[route.approverIds.indexOf(assigned) + 1] ?? null;
    return { entryId: entry.id, assignedApproverId: assigned, nextApproverId, status: nextApproverId ? "PENDING" : "APPROVED" };
  }
  const complete = route.approverIds.every(id => id === assigned || entry.approvals.some(request => request.approverId === id && request.status === "APPROVED"));
  return { entryId: entry.id, assignedApproverId: assigned, nextApproverId: null, status: complete ? "APPROVED" : "PENDING" };
}

export function resolveTimesheetStatus(entryStatuses: readonly string[], action: ApprovalAction) {
  if (action === "RETURN") return "RETURNED" as const;
  if (entryStatuses.includes("REJECTED")) return "REJECTED" as const;
  return entryStatuses.every(status => status === "APPROVED") ? "APPROVED" as const : "PARTIALLY_APPROVED" as const;
}
