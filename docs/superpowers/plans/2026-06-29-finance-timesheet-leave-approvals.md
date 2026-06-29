# Finance Timesheet & Leave Approvals Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give the Finance role a UI to view all timesheets and leave requests and approve/reject any of them, independent of the manager approval chain.

**Architecture:** A self-contained Finance action layer (`src/actions/finance-approvals.ts`) backed by pure, unit-tested helpers (`src/lib/finance/financeApprovalHelpers.ts`). API routes mirror the existing `api/approvals` shape. Two new Finance pages render client components for timesheets and leaves. The existing manager engine (`src/actions/approvals.ts`) is untouched.

**Tech Stack:** Next.js 16, React 19, TypeScript (strict), Prisma 7, Zod 4, Tailwind, lucide-react. Tests: `node --test` via tsx (`npm test`).

## Global Constraints

- TypeScript strict mode; never use `any`.
- Validate all action/route inputs with Zod.
- Server actions/routes must re-verify the Finance role (do not trust the layout gate alone).
- Result shape: `{ success: true, data }` or `{ success: false, error }` (match existing actions).
- Audit every decision via `prisma.auditLog.create`.
- `"use server"` files may export only async functions — pure helpers live in a non-`"use server"` module.
- Prisma enums import from `../generated/prisma` (runtime values): `ApprovalStatus`, `TimesheetStatus`, `LeaveStatus`.
- Finance override is org-wide (no project scoping) and may act on any status; prior approval rows are preserved (history kept).
- Component files under 300 lines; functions under 75 lines.
- This feature deliberately overrides the CLAUDE.md rule "Finance never approves Timesheets" per the approved spec (`docs/superpowers/specs/2026-06-29-finance-timesheet-leave-approvals-design.md`).

---

### Task 1: Pure helpers + Zod schemas (TDD)

**Files:**
- Create: `src/lib/finance/financeApprovalHelpers.ts`
- Test: `src/lib/finance/financeApprovalHelpers.test.ts`

**Interfaces:**
- Consumes: `ApprovalStatus`, `TimesheetStatus` from `../../generated/prisma`.
- Produces:
  - `computeTimesheetHeaderStatus(statuses: ApprovalStatus[]): TimesheetStatus`
  - `isFinanceRole(roleNames: string[]): boolean`
  - `financeDecisionSchema` (Zod) → `{ action: "APPROVE" | "REJECT"; comments?: string }`
  - `financeTimesheetFilterSchema` (Zod) → `{ status?, employeeId?, fromDate?, toDate?, page, pageSize }`
  - `financeLeaveFilterSchema` (Zod) → `{ status?, employeeId?, fromDate?, toDate?, page, pageSize }`
  - Types: `FinanceDecisionInput`, `FinanceTimesheetFilter`, `FinanceLeaveFilter`

- [ ] **Step 1: Write the failing test**

```ts
// src/lib/finance/financeApprovalHelpers.test.ts
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  computeTimesheetHeaderStatus,
  isFinanceRole,
  financeDecisionSchema,
  financeTimesheetFilterSchema,
  financeLeaveFilterSchema,
} from "./financeApprovalHelpers";
import { ApprovalStatus, TimesheetStatus } from "../../generated/prisma";

describe("computeTimesheetHeaderStatus", () => {
  it("returns APPROVED when every entry is approved", () => {
    const result = computeTimesheetHeaderStatus([
      ApprovalStatus.APPROVED,
      ApprovalStatus.APPROVED,
    ]);
    assert.equal(result, TimesheetStatus.APPROVED);
  });

  it("returns REJECTED when any entry is rejected and not all approved", () => {
    const result = computeTimesheetHeaderStatus([
      ApprovalStatus.APPROVED,
      ApprovalStatus.REJECTED,
    ]);
    assert.equal(result, TimesheetStatus.REJECTED);
  });

  it("returns PARTIALLY_APPROVED when some remain pending and none rejected", () => {
    const result = computeTimesheetHeaderStatus([
      ApprovalStatus.APPROVED,
      ApprovalStatus.PENDING,
    ]);
    assert.equal(result, TimesheetStatus.PARTIALLY_APPROVED);
  });

  it("returns PARTIALLY_APPROVED for an empty entry list", () => {
    assert.equal(
      computeTimesheetHeaderStatus([]),
      TimesheetStatus.PARTIALLY_APPROVED
    );
  });
});

describe("isFinanceRole", () => {
  it("is true when a finance role is present, case-insensitive", () => {
    assert.equal(isFinanceRole(["Employee", "Finance"]), true);
    assert.equal(isFinanceRole(["finance"]), true);
  });

  it("is false when no finance role is present", () => {
    assert.equal(isFinanceRole(["Employee", "Delivery Manager"]), false);
    assert.equal(isFinanceRole([]), false);
  });
});

describe("financeDecisionSchema", () => {
  it("accepts APPROVE without comments", () => {
    const parsed = financeDecisionSchema.parse({ action: "APPROVE" });
    assert.equal(parsed.action, "APPROVE");
  });

  it("requires comments when rejecting", () => {
    const result = financeDecisionSchema.safeParse({ action: "REJECT" });
    assert.equal(result.success, false);
  });

  it("accepts REJECT with comments", () => {
    const parsed = financeDecisionSchema.parse({
      action: "REJECT",
      comments: "Hours not billable.",
    });
    assert.equal(parsed.comments, "Hours not billable.");
  });
});

describe("filter schemas", () => {
  it("defaults page and pageSize for timesheets", () => {
    const parsed = financeTimesheetFilterSchema.parse({});
    assert.equal(parsed.page, 1);
    assert.equal(parsed.pageSize, 25);
  });

  it("coerces numeric query params for leaves", () => {
    const parsed = financeLeaveFilterSchema.parse({ page: "2", pageSize: "10" });
    assert.equal(parsed.page, 2);
    assert.equal(parsed.pageSize, 10);
  });

  it("rejects an unknown timesheet status", () => {
    const result = financeTimesheetFilterSchema.safeParse({ status: "BOGUS" });
    assert.equal(result.success, false);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test`
Expected: FAIL — cannot find module `./financeApprovalHelpers`.

- [ ] **Step 3: Write minimal implementation**

```ts
// src/lib/finance/financeApprovalHelpers.ts
import { z } from "zod";
import { ApprovalStatus, TimesheetStatus } from "../../generated/prisma";

/**
 * Derive a header status from the approval statuses of all its entries.
 * Mirrors the manager engine's rule: all approved -> APPROVED,
 * else any rejected -> REJECTED, else PARTIALLY_APPROVED.
 */
export function computeTimesheetHeaderStatus(
  statuses: ApprovalStatus[]
): TimesheetStatus {
  if (statuses.length > 0 && statuses.every((s) => s === ApprovalStatus.APPROVED)) {
    return TimesheetStatus.APPROVED;
  }
  if (statuses.some((s) => s === ApprovalStatus.REJECTED)) {
    return TimesheetStatus.REJECTED;
  }
  return TimesheetStatus.PARTIALLY_APPROVED;
}

export function isFinanceRole(roleNames: string[]): boolean {
  return roleNames.some((name) => name.toLowerCase() === "finance");
}

export const financeDecisionSchema = z
  .object({
    action: z.enum(["APPROVE", "REJECT"]),
    comments: z.string().trim().min(1).optional(),
  })
  .refine((d) => d.action !== "REJECT" || !!d.comments, {
    message: "A reason is required when rejecting.",
    path: ["comments"],
  });

const TIMESHEET_STATUS_VALUES = [
  "DRAFT",
  "SUBMITTED",
  "PARTIALLY_APPROVED",
  "APPROVED",
  "REJECTED",
  "RETURNED",
  "OVERDUE",
] as const;

const LEAVE_STATUS_VALUES = [
  "PENDING",
  "APPROVED",
  "REJECTED",
  "CANCELLED",
] as const;

const baseFilter = {
  employeeId: z.string().min(1).optional(),
  fromDate: z.string().min(1).optional(),
  toDate: z.string().min(1).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
};

export const financeTimesheetFilterSchema = z.object({
  status: z.enum(TIMESHEET_STATUS_VALUES).optional(),
  ...baseFilter,
});

export const financeLeaveFilterSchema = z.object({
  status: z.enum(LEAVE_STATUS_VALUES).optional(),
  ...baseFilter,
});

export type FinanceDecisionInput = z.infer<typeof financeDecisionSchema>;
export type FinanceTimesheetFilter = z.infer<typeof financeTimesheetFilterSchema>;
export type FinanceLeaveFilter = z.infer<typeof financeLeaveFilterSchema>;
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test`
Expected: PASS — all assertions in `financeApprovalHelpers.test.ts` green.

- [ ] **Step 5: Commit**

```bash
git add src/lib/finance/financeApprovalHelpers.ts src/lib/finance/financeApprovalHelpers.test.ts
git commit -m "feat: add finance approval pure helpers and schemas"
```

---

### Task 2: Finance action layer

**Files:**
- Create: `src/actions/finance-approvals.ts`

**Interfaces:**
- Consumes from Task 1: `computeTimesheetHeaderStatus`, `isFinanceRole`, `financeDecisionSchema`, `financeTimesheetFilterSchema`, `financeLeaveFilterSchema`, and their inferred types.
- Consumes: `prisma` from `../lib/prisma`; `getCurrentUser` from `../lib/auth`; enums from `../generated/prisma`; `revalidatePath` from `next/cache`.
- Produces (all async, all return the standard result shape):
  - `getFinanceTimesheets(filter: unknown)` → `data: { rows: FinanceTimesheetRow[]; total: number }`
  - `getFinanceLeaves(filter: unknown)` → `data: { rows: FinanceLeaveRow[]; total: number }`
  - `submitFinanceTimesheetDecision(headerId: string, input: unknown)` → `data: { status: TimesheetStatus }`
  - `submitFinanceLeaveDecision(leaveId: string, input: unknown)` → `data: { status: LeaveStatus }`
  - `submitFinanceBulkTimesheetDecision(headerIds: string[], input: unknown)` → `data: { processed: number }`
  - `submitFinanceBulkLeaveDecision(leaveIds: string[], input: unknown)` → `data: { processed: number }`
  - Exported row types `FinanceTimesheetRow`, `FinanceLeaveRow` (consumed by Task 4).

> No unit test: these functions depend on Prisma/session and the project's test harness covers pure logic only (the tested logic lives in Task 1). Verification is via `npx tsc --noEmit` in Step 4 and manual run later.

- [ ] **Step 1: Create the file with the role guard and reads**

```ts
// src/actions/finance-approvals.ts
"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "../lib/prisma";
import { getCurrentUser } from "../lib/auth";
import {
  ApprovalStatus,
  TimesheetStatus,
  LeaveStatus,
} from "../generated/prisma";
import {
  computeTimesheetHeaderStatus,
  isFinanceRole,
  financeDecisionSchema,
  financeTimesheetFilterSchema,
  financeLeaveFilterSchema,
} from "../lib/finance/financeApprovalHelpers";

export interface FinanceTimesheetRow {
  id: string;
  employeeName: string;
  employeeId: string;
  weekStart: Date;
  weekEnd: Date;
  totalHours: number;
  status: TimesheetStatus;
  submittedAt: Date | null;
}

export interface FinanceLeaveRow {
  id: string;
  employeeName: string;
  employeeId: string;
  leaveType: string;
  fromDate: Date;
  toDate: Date;
  totalDays: number;
  reason: string;
  status: LeaveStatus;
}

type Result<T> = { success: true; data: T } | { success: false; error: string };

async function requireFinanceUser(): Promise<
  { ok: true; userId: string } | { ok: false; error: string }
> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "Unauthorized" };
  const roleNames = (user.userRoles || []).map((ur) => ur.role.name);
  if (!isFinanceRole(roleNames)) return { ok: false, error: "Forbidden" };
  return { ok: true, userId: user.id };
}

function dateRangeWhere(fromDate?: string, toDate?: string) {
  const range: { gte?: Date; lte?: Date } = {};
  if (fromDate) range.gte = new Date(fromDate);
  if (toDate) range.lte = new Date(toDate);
  return Object.keys(range).length ? range : undefined;
}

export async function getFinanceTimesheets(
  filter: unknown
): Promise<Result<{ rows: FinanceTimesheetRow[]; total: number }>> {
  try {
    const auth = await requireFinanceUser();
    if (!auth.ok) return { success: false, error: auth.error };

    const f = financeTimesheetFilterSchema.parse(filter ?? {});
    const where = {
      isActive: true,
      ...(f.status ? { status: f.status as TimesheetStatus } : {}),
      ...(f.employeeId ? { employeeId: f.employeeId } : {}),
      ...(dateRangeWhere(f.fromDate, f.toDate)
        ? { weekStart: dateRangeWhere(f.fromDate, f.toDate) }
        : {}),
    };

    const [headers, total] = await Promise.all([
      prisma.timesheetHeader.findMany({
        where,
        include: {
          employee: true,
          days: { include: { entries: true } },
        },
        orderBy: { weekStart: "desc" },
        skip: (f.page - 1) * f.pageSize,
        take: f.pageSize,
      }),
      prisma.timesheetHeader.count({ where }),
    ]);

    const rows: FinanceTimesheetRow[] = headers.map((h) => {
      const totalHours = h.days.reduce(
        (sum, d) =>
          sum + d.entries.reduce((s, e) => s + Number(e.hours), 0),
        0
      );
      return {
        id: h.id,
        employeeName: `${h.employee.firstName} ${h.employee.lastName}`,
        employeeId: h.employeeId,
        weekStart: h.weekStart,
        weekEnd: h.weekEnd,
        totalHours,
        status: h.status,
        submittedAt: h.submittedAt,
      };
    });

    return { success: true, data: { rows, total } };
  } catch (error) {
    return { success: false, error: (error as Error).message };
  }
}

export async function getFinanceLeaves(
  filter: unknown
): Promise<Result<{ rows: FinanceLeaveRow[]; total: number }>> {
  try {
    const auth = await requireFinanceUser();
    if (!auth.ok) return { success: false, error: auth.error };

    const f = financeLeaveFilterSchema.parse(filter ?? {});
    const where = {
      isActive: true,
      ...(f.status ? { status: f.status as LeaveStatus } : {}),
      ...(f.employeeId ? { employeeId: f.employeeId } : {}),
      ...(dateRangeWhere(f.fromDate, f.toDate)
        ? { fromDate: dateRangeWhere(f.fromDate, f.toDate) }
        : {}),
    };

    const [leaves, total] = await Promise.all([
      prisma.leaveRequest.findMany({
        where,
        include: { employee: true, leaveType: true },
        orderBy: { createdAt: "desc" },
        skip: (f.page - 1) * f.pageSize,
        take: f.pageSize,
      }),
      prisma.leaveRequest.count({ where }),
    ]);

    const rows: FinanceLeaveRow[] = leaves.map((l) => ({
      id: l.id,
      employeeName: `${l.employee.firstName} ${l.employee.lastName}`,
      employeeId: l.employeeId,
      leaveType: l.leaveType.name,
      fromDate: l.fromDate,
      toDate: l.toDate,
      totalDays: Number(l.totalDays),
      reason: l.reason || "No reason specified",
      status: l.status,
    }));

    return { success: true, data: { rows, total } };
  } catch (error) {
    return { success: false, error: (error as Error).message };
  }
}
```

- [ ] **Step 2: Append the write actions to the same file**

```ts
export async function submitFinanceTimesheetDecision(
  headerId: string,
  input: unknown
): Promise<Result<{ status: TimesheetStatus }>> {
  try {
    const auth = await requireFinanceUser();
    if (!auth.ok) return { success: false, error: auth.error };
    const { action, comments } = financeDecisionSchema.parse(input);

    const entryStatus =
      action === "APPROVE" ? ApprovalStatus.APPROVED : ApprovalStatus.REJECTED;

    const finalStatus = await prisma.$transaction(async (tx) => {
      const header = await tx.timesheetHeader.findUnique({
        where: { id: headerId },
        include: { days: { include: { entries: true } } },
      });
      if (!header) throw new Error("Timesheet not found");

      for (const day of header.days) {
        for (const entry of day.entries) {
          // Override every entry regardless of project or prior status.
          await tx.timesheetEntry.update({
            where: { id: entry.id },
            data: { approvalStatus: entryStatus },
          });
          // Append a new approval row (prior rows are preserved -> history kept).
          await tx.timesheetApproval.create({
            data: {
              timesheetHeaderId: header.id,
              timesheetEntryId: entry.id,
              approverId: auth.userId,
              status: entryStatus,
              comments,
              approvedAt: new Date(),
            },
          });
        }
      }

      const allEntryStatuses = header.days.flatMap((d) =>
        d.entries.map(() => entryStatus)
      );
      const status = computeTimesheetHeaderStatus(allEntryStatuses);

      await tx.timesheetHeader.update({
        where: { id: header.id },
        data: { status },
      });

      await tx.auditLog.create({
        data: {
          userId: auth.userId,
          entity: "Timesheet",
          entityId: header.id,
          action,
          newValue: { comment: comments ?? null, financeOverride: true },
        },
      });

      return status;
    });

    revalidatePath("/dashboard/finance/timesheet-approvals");
    return { success: true, data: { status: finalStatus } };
  } catch (error) {
    return { success: false, error: (error as Error).message };
  }
}

export async function submitFinanceLeaveDecision(
  leaveId: string,
  input: unknown
): Promise<Result<{ status: LeaveStatus }>> {
  try {
    const auth = await requireFinanceUser();
    if (!auth.ok) return { success: false, error: auth.error };
    const { action, comments } = financeDecisionSchema.parse(input);

    const status =
      action === "APPROVE" ? LeaveStatus.APPROVED : LeaveStatus.REJECTED;

    await prisma.$transaction(async (tx) => {
      const leave = await tx.leaveRequest.findUnique({ where: { id: leaveId } });
      if (!leave) throw new Error("Leave request not found");

      await tx.leaveRequest.update({
        where: { id: leaveId },
        data: { status, approvedById: auth.userId },
      });

      await tx.auditLog.create({
        data: {
          userId: auth.userId,
          entity: "Leave",
          entityId: leaveId,
          action,
          newValue: { comment: comments ?? null, financeOverride: true },
        },
      });
    });

    revalidatePath("/dashboard/finance/leave-approvals");
    return { success: true, data: { status } };
  } catch (error) {
    return { success: false, error: (error as Error).message };
  }
}

export async function submitFinanceBulkTimesheetDecision(
  headerIds: string[],
  input: unknown
): Promise<Result<{ processed: number }>> {
  let processed = 0;
  for (const id of headerIds) {
    const res = await submitFinanceTimesheetDecision(id, input);
    if (!res.success) return { success: false, error: res.error };
    processed += 1;
  }
  return { success: true, data: { processed } };
}

export async function submitFinanceBulkLeaveDecision(
  leaveIds: string[],
  input: unknown
): Promise<Result<{ processed: number }>> {
  let processed = 0;
  for (const id of leaveIds) {
    const res = await submitFinanceLeaveDecision(id, input);
    if (!res.success) return { success: false, error: res.error };
    processed += 1;
  }
  return { success: true, data: { processed } };
}
```

- [ ] **Step 3: Run the unit suite to confirm nothing regressed**

Run: `npm test`
Expected: PASS — Task 1 tests still green (this task adds no tests).

- [ ] **Step 4: Type-check the new action file**

Run: `npx tsc --noEmit`
Expected: No errors referencing `src/actions/finance-approvals.ts`.

- [ ] **Step 5: Commit**

```bash
git add src/actions/finance-approvals.ts
git commit -m "feat: add finance timesheet and leave approval actions"
```

---

### Task 3: API routes

**Files:**
- Create: `src/app/api/finance/approvals/timesheets/route.ts`
- Create: `src/app/api/finance/approvals/leaves/route.ts`

**Interfaces:**
- Consumes from Task 2: `getFinanceTimesheets`, `submitFinanceTimesheetDecision`, `submitFinanceBulkTimesheetDecision`, `getFinanceLeaves`, `submitFinanceLeaveDecision`, `submitFinanceBulkLeaveDecision`.
- Produces: `GET` (list, query-param filters) and `POST` (single or bulk decision) JSON endpoints. POST body for single: `{ id, action, comments? }`; for bulk: `{ ids: string[], action, comments? }`.

- [ ] **Step 1: Create the timesheets route**

```ts
// src/app/api/finance/approvals/timesheets/route.ts
import { NextResponse } from "next/server";
import {
  getFinanceTimesheets,
  submitFinanceTimesheetDecision,
  submitFinanceBulkTimesheetDecision,
} from "@/actions/finance-approvals";

function statusFor(error: string): number {
  if (error === "Unauthorized") return 401;
  if (error === "Forbidden") return 403;
  return 400;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const filter = Object.fromEntries(searchParams.entries());
  const res = await getFinanceTimesheets(filter);
  if (!res.success) {
    return NextResponse.json({ error: res.error }, { status: statusFor(res.error) });
  }
  return NextResponse.json(res.data);
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { id, ids, action, comments } = body;
    const input = { action, comments };

    if (Array.isArray(ids)) {
      const res = await submitFinanceBulkTimesheetDecision(ids, input);
      if (!res.success) {
        return NextResponse.json({ error: res.error }, { status: statusFor(res.error) });
      }
      return NextResponse.json({ success: true, ...res.data });
    }

    if (typeof id === "string") {
      const res = await submitFinanceTimesheetDecision(id, input);
      if (!res.success) {
        return NextResponse.json({ error: res.error }, { status: statusFor(res.error) });
      }
      return NextResponse.json({ success: true, ...res.data });
    }

    return NextResponse.json({ error: "Provide `id` or `ids`." }, { status: 400 });
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message }, { status: 400 });
  }
}
```

- [ ] **Step 2: Create the leaves route**

```ts
// src/app/api/finance/approvals/leaves/route.ts
import { NextResponse } from "next/server";
import {
  getFinanceLeaves,
  submitFinanceLeaveDecision,
  submitFinanceBulkLeaveDecision,
} from "@/actions/finance-approvals";

function statusFor(error: string): number {
  if (error === "Unauthorized") return 401;
  if (error === "Forbidden") return 403;
  return 400;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const filter = Object.fromEntries(searchParams.entries());
  const res = await getFinanceLeaves(filter);
  if (!res.success) {
    return NextResponse.json({ error: res.error }, { status: statusFor(res.error) });
  }
  return NextResponse.json(res.data);
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { id, ids, action, comments } = body;
    const input = { action, comments };

    if (Array.isArray(ids)) {
      const res = await submitFinanceBulkLeaveDecision(ids, input);
      if (!res.success) {
        return NextResponse.json({ error: res.error }, { status: statusFor(res.error) });
      }
      return NextResponse.json({ success: true, ...res.data });
    }

    if (typeof id === "string") {
      const res = await submitFinanceLeaveDecision(id, input);
      if (!res.success) {
        return NextResponse.json({ error: res.error }, { status: statusFor(res.error) });
      }
      return NextResponse.json({ success: true, ...res.data });
    }

    return NextResponse.json({ error: "Provide `id` or `ids`." }, { status: 400 });
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message }, { status: 400 });
  }
}
```

- [ ] **Step 3: Type-check**

Run: `npx tsc --noEmit`
Expected: No errors in the two new route files.

- [ ] **Step 4: Commit**

```bash
git add src/app/api/finance/approvals
git commit -m "feat: add finance approvals API routes"
```

---

### Task 4: Client components + pages

**Files:**
- Create: `src/components/FinanceTimesheetApprovalsClient.tsx`
- Create: `src/components/FinanceLeaveApprovalsClient.tsx`
- Create: `src/app/dashboard/finance/timesheet-approvals/page.tsx`
- Create: `src/app/dashboard/finance/leave-approvals/page.tsx`

**Interfaces:**
- Consumes from Task 2: `getFinanceTimesheets`, `getFinanceLeaves`, and types `FinanceTimesheetRow`, `FinanceLeaveRow`.
- Consumes from Task 2 (via the page, passed as server-action props): `submitFinanceTimesheetDecision`, `submitFinanceLeaveDecision`.
- Produces: two route pages under `/dashboard/finance/...`.

> The client calls the server actions directly (imported into the client and invoked inside `startTransition`), matching `ExpenseManagementClient` which imports `approveRejectExpense` from `actions/finance`. Reject opens a dialog requiring a reason.

- [ ] **Step 1: Create the timesheet client component**

```tsx
// src/components/FinanceTimesheetApprovalsClient.tsx
"use client";

import React, { useState, useTransition } from "react";
import {
  submitFinanceTimesheetDecision,
  type FinanceTimesheetRow,
} from "../actions/finance-approvals";
import { Clock, CheckCircle2, AlertCircle, Loader2 } from "lucide-react";

const STATUS_BADGE: Record<string, string> = {
  APPROVED: "bg-emerald-500/10 text-emerald-600 ring-emerald-500/20 dark:text-emerald-400",
  REJECTED: "bg-rose-500/10 text-rose-600 ring-rose-500/20 dark:text-rose-400",
  PARTIALLY_APPROVED: "bg-sky-500/10 text-sky-600 ring-sky-500/20 dark:text-sky-400",
  SUBMITTED: "bg-amber-500/10 text-amber-600 ring-amber-500/20 dark:text-amber-400",
  DRAFT: "bg-muted text-muted-foreground ring-border",
  RETURNED: "bg-orange-500/10 text-orange-600 ring-orange-500/20 dark:text-orange-400",
  OVERDUE: "bg-rose-500/10 text-rose-600 ring-rose-500/20 dark:text-rose-400",
};

interface Props {
  initialRows: FinanceTimesheetRow[];
}

export default function FinanceTimesheetApprovalsClient({ initialRows }: Props) {
  const [rows, setRows] = useState<FinanceTimesheetRow[]>(initialRows);
  const [isPending, startTransition] = useTransition();
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [rejectId, setRejectId] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [msg, setMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const apply = (id: string, action: "APPROVE" | "REJECT", comments?: string) => {
    setMsg(null);
    setPendingId(id);
    startTransition(async () => {
      const res = await submitFinanceTimesheetDecision(id, { action, comments });
      if (res.success) {
        setRows((prev) =>
          prev.map((r) => (r.id === id ? { ...r, status: res.data.status } : r))
        );
        setMsg({ type: "success", text: `Timesheet ${action.toLowerCase()}d.` });
      } else {
        setMsg({ type: "error", text: res.error });
      }
      setPendingId(null);
    });
  };

  return (
    <div className="space-y-6">
      {msg && (
        <div
          role={msg.type === "error" ? "alert" : "status"}
          aria-live="polite"
          className={`flex items-center gap-3 rounded-xl border p-4 text-sm ${
            msg.type === "success"
              ? "border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
              : "border-destructive/30 bg-destructive/10 text-destructive"
          }`}
        >
          {msg.type === "success" ? (
            <CheckCircle2 className="size-5 shrink-0" />
          ) : (
            <AlertCircle className="size-5 shrink-0" />
          )}
          <span>{msg.text}</span>
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        {rows.length === 0 ? (
          <div className="p-12 text-center">
            <Clock className="mx-auto mb-3 size-8 text-muted-foreground/50" />
            <h4 className="text-sm font-semibold text-foreground">No timesheets found</h4>
            <p className="mt-1 text-xs text-muted-foreground">
              No timesheets match the current view.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  <th className="p-4">Employee</th>
                  <th className="p-4">Week</th>
                  <th className="p-4 text-right">Hours</th>
                  <th className="p-4">Status</th>
                  <th className="p-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((r) => (
                  <tr key={r.id} className="transition hover:bg-muted/40">
                    <td className="p-4 font-semibold text-foreground">{r.employeeName}</td>
                    <td className="p-4 text-muted-foreground">
                      {new Date(r.weekStart).toLocaleDateString()} –{" "}
                      {new Date(r.weekEnd).toLocaleDateString()}
                    </td>
                    <td className="p-4 text-right font-bold tabular-nums text-foreground">
                      {r.totalHours.toFixed(2)}
                    </td>
                    <td className="p-4">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-semibold ring-1 ring-inset ${
                          STATUS_BADGE[r.status] ?? STATUS_BADGE.DRAFT
                        }`}
                      >
                        {r.status}
                      </span>
                    </td>
                    <td className="p-4 text-right">
                      <div className="inline-flex gap-2">
                        <button
                          onClick={() => apply(r.id, "APPROVE")}
                          disabled={isPending}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white transition hover:bg-emerald-600/90 disabled:opacity-50 dark:bg-emerald-500"
                        >
                          {isPending && pendingId === r.id && (
                            <Loader2 className="size-3 animate-spin" />
                          )}
                          Approve
                        </button>
                        <button
                          onClick={() => {
                            setRejectId(r.id);
                            setReason("");
                          }}
                          disabled={isPending}
                          className="cursor-pointer rounded-lg bg-destructive px-2.5 py-1 text-xs font-semibold text-white transition hover:bg-destructive/90 disabled:opacity-50"
                        >
                          Reject
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {rejectId && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          onClick={() => setRejectId(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Reject timesheet"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md space-y-4 rounded-2xl border border-border bg-card p-6 shadow-2xl"
          >
            <h4 className="text-sm font-bold text-foreground">Reject timesheet</h4>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Reason for rejection (required)"
              className="h-24 w-full rounded-lg border border-border bg-background p-3 text-xs text-foreground"
            />
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setRejectId(null)}
                className="rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-muted"
              >
                Cancel
              </button>
              <button
                disabled={reason.trim().length === 0}
                onClick={() => {
                  const id = rejectId;
                  setRejectId(null);
                  if (id) apply(id, "REJECT", reason.trim());
                }}
                className="rounded-lg bg-destructive px-3 py-1.5 text-xs font-semibold text-white hover:bg-destructive/90 disabled:opacity-50"
              >
                Confirm reject
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 2: Create the leave client component**

```tsx
// src/components/FinanceLeaveApprovalsClient.tsx
"use client";

import React, { useState, useTransition } from "react";
import {
  submitFinanceLeaveDecision,
  type FinanceLeaveRow,
} from "../actions/finance-approvals";
import { CalendarDays, CheckCircle2, AlertCircle, Loader2 } from "lucide-react";

const STATUS_BADGE: Record<string, string> = {
  APPROVED: "bg-emerald-500/10 text-emerald-600 ring-emerald-500/20 dark:text-emerald-400",
  REJECTED: "bg-rose-500/10 text-rose-600 ring-rose-500/20 dark:text-rose-400",
  PENDING: "bg-amber-500/10 text-amber-600 ring-amber-500/20 dark:text-amber-400",
  CANCELLED: "bg-muted text-muted-foreground ring-border",
};

interface Props {
  initialRows: FinanceLeaveRow[];
}

export default function FinanceLeaveApprovalsClient({ initialRows }: Props) {
  const [rows, setRows] = useState<FinanceLeaveRow[]>(initialRows);
  const [isPending, startTransition] = useTransition();
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [rejectId, setRejectId] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [msg, setMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const apply = (id: string, action: "APPROVE" | "REJECT", comments?: string) => {
    setMsg(null);
    setPendingId(id);
    startTransition(async () => {
      const res = await submitFinanceLeaveDecision(id, { action, comments });
      if (res.success) {
        setRows((prev) =>
          prev.map((r) => (r.id === id ? { ...r, status: res.data.status } : r))
        );
        setMsg({ type: "success", text: `Leave ${action.toLowerCase()}d.` });
      } else {
        setMsg({ type: "error", text: res.error });
      }
      setPendingId(null);
    });
  };

  return (
    <div className="space-y-6">
      {msg && (
        <div
          role={msg.type === "error" ? "alert" : "status"}
          aria-live="polite"
          className={`flex items-center gap-3 rounded-xl border p-4 text-sm ${
            msg.type === "success"
              ? "border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
              : "border-destructive/30 bg-destructive/10 text-destructive"
          }`}
        >
          {msg.type === "success" ? (
            <CheckCircle2 className="size-5 shrink-0" />
          ) : (
            <AlertCircle className="size-5 shrink-0" />
          )}
          <span>{msg.text}</span>
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        {rows.length === 0 ? (
          <div className="p-12 text-center">
            <CalendarDays className="mx-auto mb-3 size-8 text-muted-foreground/50" />
            <h4 className="text-sm font-semibold text-foreground">No leave requests found</h4>
            <p className="mt-1 text-xs text-muted-foreground">
              No leave requests match the current view.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  <th className="p-4">Employee</th>
                  <th className="p-4">Type</th>
                  <th className="p-4">Period</th>
                  <th className="p-4 text-right">Days</th>
                  <th className="p-4">Status</th>
                  <th className="p-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((r) => (
                  <tr key={r.id} className="transition hover:bg-muted/40">
                    <td className="p-4 font-semibold text-foreground">{r.employeeName}</td>
                    <td className="p-4 text-muted-foreground">{r.leaveType}</td>
                    <td className="p-4 text-muted-foreground">
                      {new Date(r.fromDate).toLocaleDateString()} –{" "}
                      {new Date(r.toDate).toLocaleDateString()}
                    </td>
                    <td className="p-4 text-right font-bold tabular-nums text-foreground">
                      {r.totalDays}
                    </td>
                    <td className="p-4">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-semibold ring-1 ring-inset ${
                          STATUS_BADGE[r.status] ?? STATUS_BADGE.PENDING
                        }`}
                      >
                        {r.status}
                      </span>
                    </td>
                    <td className="p-4 text-right">
                      <div className="inline-flex gap-2">
                        <button
                          onClick={() => apply(r.id, "APPROVE")}
                          disabled={isPending}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white transition hover:bg-emerald-600/90 disabled:opacity-50 dark:bg-emerald-500"
                        >
                          {isPending && pendingId === r.id && (
                            <Loader2 className="size-3 animate-spin" />
                          )}
                          Approve
                        </button>
                        <button
                          onClick={() => {
                            setRejectId(r.id);
                            setReason("");
                          }}
                          disabled={isPending}
                          className="cursor-pointer rounded-lg bg-destructive px-2.5 py-1 text-xs font-semibold text-white transition hover:bg-destructive/90 disabled:opacity-50"
                        >
                          Reject
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {rejectId && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          onClick={() => setRejectId(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Reject leave"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md space-y-4 rounded-2xl border border-border bg-card p-6 shadow-2xl"
          >
            <h4 className="text-sm font-bold text-foreground">Reject leave request</h4>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Reason for rejection (required)"
              className="h-24 w-full rounded-lg border border-border bg-background p-3 text-xs text-foreground"
            />
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setRejectId(null)}
                className="rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-muted"
              >
                Cancel
              </button>
              <button
                disabled={reason.trim().length === 0}
                onClick={() => {
                  const id = rejectId;
                  setRejectId(null);
                  if (id) apply(id, "REJECT", reason.trim());
                }}
                className="rounded-lg bg-destructive px-3 py-1.5 text-xs font-semibold text-white hover:bg-destructive/90 disabled:opacity-50"
              >
                Confirm reject
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 3: Create the timesheet page**

```tsx
// src/app/dashboard/finance/timesheet-approvals/page.tsx
import React from "react";
import { Clock } from "lucide-react";
import { getFinanceTimesheets } from "../../../../actions/finance-approvals";
import FinanceTimesheetApprovalsClient from "../../../../components/FinanceTimesheetApprovalsClient";

export default async function FinanceTimesheetApprovalsPage() {
  const res = await getFinanceTimesheets({});
  const rows = res.success ? res.data.rows : [];

  return (
    <div className="space-y-6">
      <header>
        <p className="flex items-center gap-2 font-clock text-[0.62rem] font-medium uppercase tracking-[0.2em] text-muted-foreground">
          <span className="size-1.5 rounded-full bg-primary" />
          Finance
        </p>
        <h1 className="mt-2 flex items-center gap-3 font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          <span className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-inset ring-primary/15">
            <Clock className="size-5" />
          </span>
          Timesheet Approvals
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">
          Review and approve or reject any employee timesheet. Finance decisions
          override the standard manager approval chain.
        </p>
      </header>

      <FinanceTimesheetApprovalsClient initialRows={rows} />
    </div>
  );
}
```

- [ ] **Step 4: Create the leave page**

```tsx
// src/app/dashboard/finance/leave-approvals/page.tsx
import React from "react";
import { CalendarDays } from "lucide-react";
import { getFinanceLeaves } from "../../../../actions/finance-approvals";
import FinanceLeaveApprovalsClient from "../../../../components/FinanceLeaveApprovalsClient";

export default async function FinanceLeaveApprovalsPage() {
  const res = await getFinanceLeaves({});
  const rows = res.success ? res.data.rows : [];

  return (
    <div className="space-y-6">
      <header>
        <p className="flex items-center gap-2 font-clock text-[0.62rem] font-medium uppercase tracking-[0.2em] text-muted-foreground">
          <span className="size-1.5 rounded-full bg-primary" />
          Finance
        </p>
        <h1 className="mt-2 flex items-center gap-3 font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          <span className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-inset ring-primary/15">
            <CalendarDays className="size-5" />
          </span>
          Leave Approvals
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">
          Review and approve or reject any employee leave request. Finance
          decisions override the standard manager approval chain.
        </p>
      </header>

      <FinanceLeaveApprovalsClient initialRows={rows} />
    </div>
  );
}
```

- [ ] **Step 5: Type-check and commit**

Run: `npx tsc --noEmit`
Expected: No errors in the four new files.

```bash
git add src/components/FinanceTimesheetApprovalsClient.tsx src/components/FinanceLeaveApprovalsClient.tsx src/app/dashboard/finance/timesheet-approvals src/app/dashboard/finance/leave-approvals
git commit -m "feat: add finance timesheet and leave approval pages"
```

---

### Task 5: Navigation wiring

**Files:**
- Modify: `src/components/dashboard/nav-config.ts` (finance `navGroups`, after the "Overview/Billing/..." group)

**Interfaces:**
- Consumes: existing `NAV_CONFIG.finance` structure and the `lucide-react` icon imports already present at the top of the file (`Clock`, `CalendarDays` — add to the import if missing).

- [ ] **Step 1: Ensure the icons are imported**

Check the top-of-file lucide import. If `Clock` and/or `CalendarDays` are not already imported, add them to the existing `import { ... } from "lucide-react";` statement.

- [ ] **Step 2: Add a new nav group to the finance config**

In `NAV_CONFIG.finance.navGroups`, add a second group after the existing group (which currently ends with the "Reports" item, closing at `]` then `}`):

```ts
      {
        label: "Approvals",
        items: [
          {
            name: "Timesheet Approvals",
            href: "/dashboard/finance/timesheet-approvals",
            icon: Clock,
          },
          {
            name: "Leave Approvals",
            href: "/dashboard/finance/leave-approvals",
            icon: CalendarDays,
          },
        ],
      },
```

- [ ] **Step 3: Type-check**

Run: `npx tsc --noEmit`
Expected: No errors.

- [ ] **Step 4: Build to confirm pages compile and routes resolve**

Run: `npm run build`
Expected: Build succeeds; `/dashboard/finance/timesheet-approvals` and `/dashboard/finance/leave-approvals` appear in the route list.

- [ ] **Step 5: Commit**

```bash
git add src/components/dashboard/nav-config.ts
git commit -m "feat: add finance approvals nav entries"
```

---

## Self-Review

**Spec coverage:**
- View all timesheets/leaves any status → Task 2 reads (`getFinanceTimesheets`/`getFinanceLeaves`, no status restriction). ✓
- Approve/reject single + bulk → Task 2 write actions + bulk variants; Task 3 routes; Task 4 UI (single via dialog/button). ✓
- Independent override, any status, org-wide → Task 2 updates every entry, no project scoping, no status precondition. ✓
- Keep full history → Task 2 appends `TimesheetApproval` rows, never deletes prior ones; audit log per decision. ✓
- Two separate nav pages → Task 4 pages + Task 5 nav. ✓
- RBAC server-side → `requireFinanceUser` in every action; routes map 401/403. ✓
- Zod validation → Task 1 schemas used in Task 2. ✓
- Audit logging → `auditLog.create` in both write actions. ✓
- Loading/empty/error states → Task 4 (`useTransition` spinner, empty block, error `msg`). ✓
- Unit tests → Task 1 (pure helpers, matching the project's test harness). ✓

**Note on filter UI:** Task 4 ships the pages without an interactive filter bar; the action/route layer fully supports `status`/`employeeId`/date/pagination filters. A filter bar is a low-risk follow-up and is intentionally deferred (YAGNI for the first cut) — list defaults to most-recent. If the user wants filters in v1, add a small client filter form posting to the GET route.

**Type consistency:** `submitFinanceTimesheetDecision` returns `{ status }` used by the client to update the row; `FinanceTimesheetRow.status`/`FinanceLeaveRow.status` are the same enums; action input `{ action, comments }` matches `financeDecisionSchema`. ✓

**Placeholder scan:** No TBD/TODO; every code step is complete. ✓
