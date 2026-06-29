# Finance Timesheet & Leave Approvals — Design

**Date:** 2026-06-29
**Module:** Finance
**Status:** Approved for planning

---

## ⚠️ Governance Decision (Deliberate Override of CLAUDE.md)

This feature **intentionally contradicts** two standing rules in the project `CLAUDE.md`:

> "Finance never approves Timesheets. Finance only consumes approved hours."

> Approval workflow routes timesheet/leave approvals to Delivery Manager → VP, TMG → HR, Practice Head → VP. Finance is not in the chain.

The user has explicitly opted into giving Finance **full, independent override authority**. This document records that decision so the contradiction is visible to future reviewers rather than hidden.

**Decided behavior:**
- Finance can **view all** timesheets and leave requests, at **any status**, across the whole organization (no project / reporting-line scoping).
- Finance can **approve or reject any** timesheet or leave at any status — including items already approved or rejected by a manager. Finance's decision is final and overrides the manager's (**independent override model**).
- Override **keeps full history**: the manager's prior decision is preserved; Finance's action is appended as a new approval/audit record. Current status reflects Finance; the audit trail shows who decided what and when.

A follow-up task should update `CLAUDE.md` to reflect that Finance now has approval authority, so the codebase docs stop contradicting the implementation. (Out of scope for this implementation but flagged.)

---

## Goal

Add a Finance capability to review and act on **all** timesheets and leave requests, with approve/reject (single + bulk), independent of the existing manager approval chain.

## Non-Goals

- Does not change the existing DM/TMG/VP approval engine (`src/actions/approvals.ts`) — Finance gets its own isolated action layer.
- No schema migration / new status enum. Existing `TimesheetStatus`, `LeaveStatus`, `ApprovalStatus`, `TimesheetApproval`, `AuditLog` are sufficient.
- No expense/resource-request changes (Finance already handles expenses elsewhere).

---

## Why a separate action layer (not reuse `getPendingApprovals` / `submitApprovalAction`)

The existing engine:
- Scopes timesheets to the approver's own DM projects and only surfaces `SUBMITTED` headers with `PENDING` entries → Finance would see nothing.
- `submitApprovalAction` updates only entries on the approver's DM projects → cannot perform an org-wide override.

Therefore Finance needs dedicated read + write functions. Keeping them in a new file (`src/actions/finance-approvals.ts`) preserves module isolation and avoids regressing manager behavior.

---

## Architecture

### 1. Action layer — `src/actions/finance-approvals.ts`

All functions are `"use server"`, validate inputs with Zod, and **re-verify the Finance role server-side** (defense in depth beyond the layout gate). Each returns the existing `{ success, data }` / `{ success, error }` result shape.

**Reads:**

- `getFinanceTimesheets(filters)`
  - Returns all `TimesheetHeader` rows (any status), with employee name, week start, total hours, current status, and a per-entry breakdown for the detail view.
  - Filters: `status?` (TimesheetStatus), `employeeId?`, `fromDate?`, `toDate?` (by week), plus pagination (`page`, `pageSize`) and sort.
- `getFinanceLeaves(filters)`
  - Returns all `LeaveRequest` rows (any status), with employee, leave type, date range, total days, reason, current status, approver.
  - Filters: `status?` (LeaveStatus), `employeeId?`, `fromDate?`, `toDate?`, pagination, sort.

**Writes:**

- `submitFinanceTimesheetDecision(headerId, action, comments)`
  - `action`: `"APPROVE" | "REJECT"` → maps to `ApprovalStatus.APPROVED/REJECTED`.
  - In a transaction: update **every** entry on the header to the chosen status (no project scoping); set header status (`APPROVED` if all approved, `REJECTED` if any rejected, else `PARTIALLY_APPROVED`); append a `TimesheetApproval` row per entry with `approverId = finance user`, `comments`, `approvedAt`; write one `AuditLog` row (`entity: "Timesheet"`, `action`, `newValue: { comment, override: true }`).
  - History preserved: prior `TimesheetApproval` rows are not deleted.
- `submitFinanceLeaveDecision(leaveId, action, comments)`
  - Update `LeaveRequest.status` + `approvedById = finance user`; write `AuditLog` (`entity: "Leave"`).
- `submitFinanceBulkTimesheetDecision(headerIds[], action, comments)` and `submitFinanceBulkLeaveDecision(leaveIds[], action, comments)` — loop over the single-item functions in sequence.

### 2. API routes (mirror existing `api/approvals` shape)

- `src/app/api/finance/approvals/timesheets/route.ts` — `GET` (list w/ filters via query params) and `POST` (single or bulk decision).
- `src/app/api/finance/approvals/leaves/route.ts` — `GET` + `POST`.
- Each route: `getCurrentUser()` → 401 if absent; verify Finance role → 403 if not; delegate to the action; map result to status codes (`400` on validation error, `500` on action failure).

### 3. UI

Two **separate** Finance nav pages (matches the existing one-page-per-feature Finance layout):

- `src/app/dashboard/finance/timesheet-approvals/page.tsx` → renders `FinanceTimesheetApprovalsClient`.
- `src/app/dashboard/finance/leave-approvals/page.tsx` → renders `FinanceLeaveApprovalsClient`.

Client components (`src/components/`), each under the 300-line limit, ShadCN UI + Tailwind, desktop-first, dark-mode aware, keyboard accessible:

- **Filter bar:** status select, employee search/select, date range.
- **Table:** employee, period, hours/days, current status badge, actions.
- **Row actions:** Approve, Reject (Reject opens a dialog requiring a comment/reason).
- **Bulk:** checkbox selection + bulk Approve/Reject.
- **States:** loading (skeleton), empty ("No timesheets/leaves match"), error (toast/inline).
- Detail expansion for a timesheet shows its per-day entries.

### 4. Navigation — `src/components/dashboard/nav-config.ts`

Add to the `finance` config two items, grouped sensibly (e.g. a new "Approvals" group or inline):
- `Timesheet Approvals` → `/dashboard/finance/timesheet-approvals` (icon e.g. `Clock` / `CalendarCheck`).
- `Leave Approvals` → `/dashboard/finance/leave-approvals` (icon e.g. `CalendarDays`).

### 5. RBAC

- Page access: existing `finance/layout.tsx` already redirects non-Finance users.
- API + action layer: explicit Finance-role check (do not trust the layout alone — direct API/action calls must be guarded).

---

## Data Flow

```
Finance page (server) → action read → render client table
Client Approve/Reject → API route → action write (txn: update status + approval rows + audit) → revalidate → refetch
```

## Error Handling

- Zod validation on all action/route inputs; invalid → `400` with message.
- Unauthorized → `401`; non-Finance → `403`.
- Action failures caught and returned as `{ success: false, error }`; surfaced in UI as error state/toast.
- Not-found header/leave → explicit error, no partial writes (single transaction per decision).

## Testing (Definition of Done)

- Unit tests for the action layer: list filtering, single approve/reject (status transitions: all-approved → APPROVED, any-rejected → REJECTED, mixed → PARTIALLY_APPROVED), override of an already-decided item preserves prior approval rows, bulk, and Finance-role enforcement.
- Validation tests (Zod) for bad inputs.
- No lint / TypeScript / Prisma errors. No `any`. Strict mode.

---

## Files Touched / Created

**New:**
- `src/actions/finance-approvals.ts`
- `src/app/api/finance/approvals/timesheets/route.ts`
- `src/app/api/finance/approvals/leaves/route.ts`
- `src/app/dashboard/finance/timesheet-approvals/page.tsx`
- `src/app/dashboard/finance/leave-approvals/page.tsx`
- `src/components/FinanceTimesheetApprovalsClient.tsx`
- `src/components/FinanceLeaveApprovalsClient.tsx`
- Tests for the above.

**Modified:**
- `src/components/dashboard/nav-config.ts` (two finance nav items).

**Flagged follow-up (not in this implementation):**
- Update `CLAUDE.md` to reflect Finance's new approval authority.
