# Project / Allocation Decoupling Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let finance create a bare project (no delivery manager, no team), then assign the delivery manager and team members afterwards from the Allocations page.

**Architecture:** Make `Project.deliveryManagerId` nullable so a project can exist before it's staffed. The project create/edit form drops DM + member assignment. A new project-centric tab on the Allocations page assigns the DM (which stamps the DM's own allocation and becomes every member's reporting manager) and adds/removes/percentages team members. The existing per-employee "Scale to 100%" tab stays.

**Tech Stack:** Next.js 16 server actions, Prisma 7 (PostgreSQL, generated client at `src/generated/prisma`), Zod 4, React 19 + Tailwind, `node:test` for pure-function unit tests.

## Global Constraints

- TypeScript strict mode; never use `any` in new code (existing `upsertProject` uses `any` — do not widen it further; new code is strict).
- Validate all server-action input with Zod.
- RBAC: every new finance action gates on `requireFinanceUser` (Finance role only).
- Audit every mutation via `prisma.auditLog.create` (`entity`, `entityId`, `action`, `oldValue`/`newValue`).
- `allocationPercentage` is `Decimal(5,2)` — keep 2-decimal precision; reuse `scaleAllocationsTo100` for any rebalancing.
- A team member's allocation `reportingManagerId` MUST be the project's current delivery manager. Members therefore cannot be added to a project that has no DM.
- Tests follow the existing convention: pure helpers/validators are unit-tested with `node:test`; DB-touching actions are verified with `npx tsc --noEmit` + `npx eslint` + manual run (the repo has no DB test harness — do not invent one).
- Run `npm test` (all suites) and `npx tsc --noEmit` green before each commit.

---

## File Structure

**Create:**
- `src/lib/finance/projectResourcing.ts` — pure validators + types for DM/member assignment (Zod schemas, shared `ProjectResourcingError` messages). Pure, unit-tested.
- `src/lib/finance/projectResourcing.test.ts` — unit tests for the schemas.
- `src/actions/finance-project-allocations.ts` — finance server actions: list projects with staffing, assign/clear DM, add/remove member, set member %.
- `src/components/FinanceProjectAllocationsClient.tsx` — project-centric UI (assign DM, manage members).
- `src/components/FinanceAllocationsTabs.tsx` — client wrapper rendering "By Project" / "By Employee" tabs.

**Modify:**
- `prisma/schema.prisma` — `deliveryManagerId String?` + relation optional.
- `src/actions/admin.ts` — `ProjectValidation.deliveryManagerId` optional; `upsertProject` accepts bare projects; extract `resolveReportingManagerId`.
- `src/actions/employee.ts:314,329` — guard DM deref.
- `src/app/dashboard/approval-workspace/projects/[id]/page.tsx:208` — guard DM deref.
- `src/components/ProjectManagementClient.tsx` — remove DM picker + members section from the form.
- `src/app/dashboard/finance/allocations/page.tsx` — fetch projects too; render tabs.

**Reference (read-only, no change needed):** `src/actions/finance-allocations.ts` (existing per-employee scaling action + `requireFinanceUser` pattern), `src/lib/finance/allocationScaling.ts`.

---

## Phase 1 — Decouple schema & project creation

### Task 1: Make `deliveryManagerId` nullable

**Files:**
- Modify: `prisma/schema.prisma:408,418`

- [ ] **Step 1: Edit the schema**

In `prisma/schema.prisma`, change the `Project` model field and relation:

```prisma
  deliveryManagerId String?
```
```prisma
  deliveryManager   User?                @relation("DeliveryManagerProjects", fields: [deliveryManagerId], references: [id], onDelete: Restrict)
```

(Leave the `@@index([deliveryManagerId])` line as-is — indexing a nullable column is fine.)

- [ ] **Step 2: Create the migration and regenerate the client**

Run: `npx prisma migrate dev --name make_delivery_manager_nullable`
Expected: a new folder under `prisma/migrations/` with `ALTER TABLE "Project" ALTER COLUMN "deliveryManagerId" DROP NOT NULL;`, and "Your database is now in sync". This also regenerates the client at `src/generated/prisma`.

- [ ] **Step 3: Verify the client picked up the nullable type**

Run: `npx tsc --noEmit`
Expected: NEW errors only at `src/actions/employee.ts:314`, `src/actions/employee.ts:329`, and `src/app/dashboard/approval-workspace/projects/[id]/page.tsx:208` (the hard `.deliveryManager.displayName` derefs — these are fixed in Task 2). No other new errors. If other files error, note them and fix with the same `?.`/fallback pattern as Task 2.

- [ ] **Step 4: Commit**

```bash
git add prisma/schema.prisma prisma/migrations src/generated/prisma
git commit -m "feat: make Project.deliveryManagerId nullable"
```

---

### Task 2: Guard the hard non-null DM dereferences

**Files:**
- Modify: `src/actions/employee.ts:314`, `src/actions/employee.ts:329`
- Modify: `src/app/dashboard/approval-workspace/projects/[id]/page.tsx:208`

**Interfaces:**
- Produces: a single fallback string `"Unassigned"` used wherever a DM name is shown but may be absent.

- [ ] **Step 1: Fix the DM-own-projects path in employee.ts**

At `src/actions/employee.ts:314`, replace:
```ts
        deliveryManagerName: p.deliveryManager.displayName,
```
with:
```ts
        deliveryManagerName: p.deliveryManager?.displayName ?? "Unassigned",
```

- [ ] **Step 2: Fix the member path in employee.ts**

At `src/actions/employee.ts:329`, replace:
```ts
        deliveryManagerName: m.project.deliveryManager.displayName,
```
with:
```ts
        deliveryManagerName: m.project.deliveryManager?.displayName ?? "Unassigned",
```

- [ ] **Step 3: Fix the project detail page**

At `src/app/dashboard/approval-workspace/projects/[id]/page.tsx:208`, replace:
```tsx
                  { label: "Delivery Manager", value: project.deliveryManager.displayName },
```
with:
```tsx
                  { label: "Delivery Manager", value: project.deliveryManager?.displayName ?? "Unassigned" },
```

- [ ] **Step 4: Verify the read-path errors are resolved**

Run: `npx tsc --noEmit`
Expected: the three errors fixed in this task (`employee.ts:314`, `employee.ts:329`, `approval-workspace/projects/[id]/page.tsx:208`) are GONE. ONE known error remains at `src/actions/admin.ts:1041` (`oldProject.deliveryManagerId` is `string | null`) — this is nullable fallout owned by Task 3; do NOT fix it here. No other errors should appear.

- [ ] **Step 5: Commit**

```bash
git add src/actions/employee.ts "src/app/dashboard/approval-workspace/projects/[id]/page.tsx"
git commit -m "fix: tolerate projects without a delivery manager in read paths"
```

---

### Task 3: Allow `upsertProject` to create a bare project

**Files:**
- Modify: `src/actions/admin.ts:108` (validation), `src/actions/admin.ts:1004-1018` (signature), `src/actions/admin.ts:1019-1380` (transaction bodies)

**Interfaces:**
- Produces: `resolveReportingManagerId(tx, employeeId): Promise<string>` — module-level helper in `admin.ts` used by both the create and update branches; resolves an employee's active reporting manager, falling back to a TMG/Admin user, finally to the employee's own id.
- Produces: `upsertProject` now accepts `deliveryManagerId?: string` and `members?: any[]`. When `deliveryManagerId` is absent/empty, no DM allocation is created and no members are accepted (members require a DM).

- [ ] **Step 1: Make DM optional in `ProjectValidation`**

At `src/actions/admin.ts:108`, replace:
```ts
  deliveryManagerId: z.string().min(1, "Delivery Manager selection is required"),
```
with:
```ts
  deliveryManagerId: z.string().optional().nullable(),
```

- [ ] **Step 2: Relax the `upsertProject` signature**

At `src/actions/admin.ts:1010` and `:1016`, change the parameter type so DM and members are optional:
```ts
  deliveryManagerId?: string | null;
```
```ts
  members?: any[];
```

- [ ] **Step 3: Normalise members + DM at the top of `upsertProject`**

Immediately after `const validatedProject = ProjectValidation.parse(data);` (currently `src/actions/admin.ts:1020`), replace the member-parse line:
```ts
    const validatedMembers = data.members.map((m: any) => ProjectMemberValidation.parse(m));
```
with:
```ts
    const dmId = validatedProject.deliveryManagerId || null;
    // Members are staffed from the Allocations page and require a DM to act as
    // their reporting manager. Reject members on a project that has no DM.
    const incomingMembers = data.members ?? [];
    if (incomingMembers.length > 0 && !dmId) {
      return {
        success: false,
        error: "Assign a Delivery Manager before adding team members.",
      };
    }
    const validatedMembers = incomingMembers.map((m: any) =>
      ProjectMemberValidation.parse(m)
    );
```

- [ ] **Step 4: Extract `resolveReportingManagerId`**

Add this module-level helper just above `export async function upsertProject` (before `src/actions/admin.ts:1004`). It captures the existing duplicated reporting-lookup logic:

```ts
async function resolveReportingManagerId(
  tx: Prisma.TransactionClient,
  employeeId: string
): Promise<string> {
  const reporting = await tx.employeeReporting.findFirst({
    where: { employeeId, isActive: true },
    orderBy: { effectiveFrom: "desc" },
  });
  if (reporting?.managerId) return reporting.managerId;

  const fallbackMgr = await tx.user.findFirst({
    where: {
      isActive: true,
      userRoles: { some: { role: { name: { in: ["TMG", "Admin"] } } } },
    },
  });
  return fallbackMgr?.id ?? employeeId;
}
```

Ensure `Prisma` is imported at the top of `admin.ts` (it imports from `../generated/prisma`; add `Prisma` to that import if not already present).

- [ ] **Step 5: Guard the UPDATE branch's DM logic**

In the `if (data.id)` transaction (starts `src/actions/admin.ts:1032`), the block that reassigns allocations on DM change and the block that ensures a DM allocation exists must run only when `dmId` is set. Wrap the DM-change reconciliation (currently `:1038-1062`) so it uses `dmId`:

Replace the condition at `:1038`:
```ts
        if (oldProject && oldProject.deliveryManagerId !== validatedProject.deliveryManagerId) {
```
with:
```ts
        if (oldProject && dmId && oldProject.deliveryManagerId !== dmId) {
```

Inside that block, replace the two `validatedProject.deliveryManagerId` references (`:1055`, `:1059`) with `dmId`.

Also — because `oldProject.deliveryManagerId` is now `string | null`, the first (deactivate-old-DM) `updateMany` must only run when a previous DM actually existed (otherwise `employeeId: null` is a type error — this is the known `admin.ts:1041` error from Task 1). Wrap it in a null guard. Replace:
```ts
          await tx.employeeAllocation.updateMany({
            where: {
              employeeId: oldProject.deliveryManagerId,
              projectId: data.id,
              isActive: true,
            },
            data: {
              isActive: false,
            },
          });
```
with:
```ts
          if (oldProject.deliveryManagerId) {
            await tx.employeeAllocation.updateMany({
              where: {
                employeeId: oldProject.deliveryManagerId,
                projectId: data.id,
                isActive: true,
              },
              data: {
                isActive: false,
              },
            });
          }
```

Update the `project.update` data (`:1071`) to write the nullable id:
```ts
            deliveryManagerId: dmId,
```

Then wrap the "ensure DM allocation exists" block (currently `:1080-1126`) in `if (dmId) { ... }`, and inside it replace the reporting-lookup (`:1089-1112`) with:
```ts
          const reportingManagerId = await resolveReportingManagerId(tx, dmId);
```
and the two remaining `validatedProject.deliveryManagerId` uses in that block (`:1082`, `:1116`) with `dmId`.

- [ ] **Step 6: Guard the CREATE branch's DM + member logic**

In the `else` (create) transaction (the `tx.project.create` near `src/actions/admin.ts:1288`), write the nullable id:
```ts
            deliveryManagerId: dmId,
```
Then wrap the DM-allocation creation block (currently `:1297-1333`) in `if (dmId) { ... }`, replacing its reporting-lookup (`:1297-1320`) with:
```ts
          const reportingManagerId = await resolveReportingManagerId(tx, dmId);
```
and its two `validatedProject.deliveryManagerId` uses (`:1299`, `:1324`) with `dmId`. The member-creation block (`:1348-1376`) already only runs when `validatedMembers.length > 0`; replace its `reportingManagerId: validatedProject.deliveryManagerId` (`:1366`) with `reportingManagerId: dmId!` (safe — Step 3 guarantees members imply a DM).

- [ ] **Step 7: Type-check**

Run: `npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 8: Commit**

```bash
git add src/actions/admin.ts
git commit -m "feat: allow creating a project without a delivery manager or team"
```

---

## Phase 2 — Project-centric allocation server actions

### Task 4: Pure validators for project resourcing

**Files:**
- Create: `src/lib/finance/projectResourcing.ts`
- Test: `src/lib/finance/projectResourcing.test.ts`

**Interfaces:**
- Produces: `assignDeliveryManagerSchema` = `{ projectId: string; deliveryManagerId: string }`.
- Produces: `addProjectMemberSchema` = `{ projectId: string; userId: string; projectRoleId: string; startDate: string; allocationPercentage: number }`.
- Produces: `setMemberAllocationSchema` = `{ allocationId: string; allocationPercentage: number }`.
- Produces: `removeProjectMemberSchema` = `{ allocationId: string }`.
- Produces types `AddProjectMemberInput`, etc. via `z.infer`.

- [ ] **Step 1: Write the failing test**

Create `src/lib/finance/projectResourcing.test.ts`:

```ts
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  assignDeliveryManagerSchema,
  addProjectMemberSchema,
  setMemberAllocationSchema,
  removeProjectMemberSchema,
} from "./projectResourcing";

describe("assignDeliveryManagerSchema", () => {
  it("accepts a project + dm id", () => {
    const v = assignDeliveryManagerSchema.parse({
      projectId: "p1",
      deliveryManagerId: "u1",
    });
    assert.equal(v.deliveryManagerId, "u1");
  });
  it("rejects an empty dm id", () => {
    assert.throws(() =>
      assignDeliveryManagerSchema.parse({ projectId: "p1", deliveryManagerId: "" })
    );
  });
});

describe("addProjectMemberSchema", () => {
  it("accepts a full member payload", () => {
    const v = addProjectMemberSchema.parse({
      projectId: "p1",
      userId: "u2",
      projectRoleId: "r1",
      startDate: "2026-07-01",
      allocationPercentage: 50,
    });
    assert.equal(v.allocationPercentage, 50);
  });
  it("rejects a percentage over 100", () => {
    assert.throws(() =>
      addProjectMemberSchema.parse({
        projectId: "p1",
        userId: "u2",
        projectRoleId: "r1",
        startDate: "2026-07-01",
        allocationPercentage: 150,
      })
    );
  });
  it("rejects a percentage at or below 0", () => {
    assert.throws(() =>
      addProjectMemberSchema.parse({
        projectId: "p1",
        userId: "u2",
        projectRoleId: "r1",
        startDate: "2026-07-01",
        allocationPercentage: 0,
      })
    );
  });
});

describe("setMemberAllocationSchema", () => {
  it("accepts a valid percentage", () => {
    const v = setMemberAllocationSchema.parse({
      allocationId: "a1",
      allocationPercentage: 75,
    });
    assert.equal(v.allocationPercentage, 75);
  });
});

describe("removeProjectMemberSchema", () => {
  it("requires an allocation id", () => {
    assert.throws(() => removeProjectMemberSchema.parse({ allocationId: "" }));
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `node --import tsx --test "src/lib/finance/projectResourcing.test.ts"`
Expected: FAIL — cannot find module `./projectResourcing`.

- [ ] **Step 3: Implement the schemas**

Create `src/lib/finance/projectResourcing.ts`:

```ts
import { z } from "zod";

const percentage = z
  .number()
  .gt(0, "Allocation must be greater than 0%")
  .max(100, "Allocation cannot exceed 100%");

export const assignDeliveryManagerSchema = z.object({
  projectId: z.string().min(1, "projectId is required"),
  deliveryManagerId: z.string().min(1, "deliveryManagerId is required"),
});

export const addProjectMemberSchema = z.object({
  projectId: z.string().min(1, "projectId is required"),
  userId: z.string().min(1, "userId is required"),
  projectRoleId: z.string().min(1, "projectRoleId is required"),
  startDate: z
    .string()
    .refine((v) => !Number.isNaN(Date.parse(v)), "Invalid start date"),
  allocationPercentage: percentage,
});

export const setMemberAllocationSchema = z.object({
  allocationId: z.string().min(1, "allocationId is required"),
  allocationPercentage: percentage,
});

export const removeProjectMemberSchema = z.object({
  allocationId: z.string().min(1, "allocationId is required"),
});

export type AssignDeliveryManagerInput = z.infer<
  typeof assignDeliveryManagerSchema
>;
export type AddProjectMemberInput = z.infer<typeof addProjectMemberSchema>;
export type SetMemberAllocationInput = z.infer<typeof setMemberAllocationSchema>;
export type RemoveProjectMemberInput = z.infer<
  typeof removeProjectMemberSchema
>;
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `node --import tsx --test "src/lib/finance/projectResourcing.test.ts"`
Expected: PASS (8 tests).

- [ ] **Step 5: Commit**

```bash
git add src/lib/finance/projectResourcing.ts src/lib/finance/projectResourcing.test.ts
git commit -m "feat: add project resourcing validators"
```

---

### Task 5: List projects with staffing + assign/clear DM actions

**Files:**
- Create: `src/actions/finance-project-allocations.ts`

**Interfaces:**
- Consumes: `requireFinanceUser` pattern (copy from `src/actions/finance-allocations.ts:44-52` — it is module-private there, so re-declare it here identically), `assignDeliveryManagerSchema`.
- Produces:
  - `interface FinanceProjectMember { allocationId: string | null; memberId: string; userId: string; name: string; roleName: string; allocationPercentage: number }`
  - `interface FinanceProjectRow { id: string; projectCode: string; name: string; clientName: string; deliveryManagerId: string | null; deliveryManagerName: string | null; members: FinanceProjectMember[]; totalAllocated: number }`
  - `getFinanceProjects(): Promise<Result<{ projects: FinanceProjectRow[] }>>`
  - `assignProjectDeliveryManager(input: unknown): Promise<Result<{ projectId: string }>>`

- [ ] **Step 1: Create the action file with the read action**

Create `src/actions/finance-project-allocations.ts`:

```ts
"use server";

import { revalidatePath } from "next/cache";
import { Prisma, AllocationStatus } from "../generated/prisma";
import { prisma } from "../lib/prisma";
import { getCurrentUser } from "../lib/auth";
import { isFinanceRole } from "../lib/finance/financeApprovalHelpers";
import {
  assignDeliveryManagerSchema,
  addProjectMemberSchema,
  setMemberAllocationSchema,
  removeProjectMemberSchema,
} from "../lib/finance/projectResourcing";

export interface FinanceProjectMember {
  allocationId: string | null;
  memberId: string;
  userId: string;
  name: string;
  roleName: string;
  allocationPercentage: number;
}

export interface FinanceProjectRow {
  id: string;
  projectCode: string;
  name: string;
  clientName: string;
  deliveryManagerId: string | null;
  deliveryManagerName: string | null;
  members: FinanceProjectMember[];
  totalAllocated: number;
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

async function resolveReportingManagerId(
  tx: Prisma.TransactionClient,
  employeeId: string
): Promise<string> {
  const reporting = await tx.employeeReporting.findFirst({
    where: { employeeId, isActive: true },
    orderBy: { effectiveFrom: "desc" },
  });
  if (reporting?.managerId) return reporting.managerId;
  const fallbackMgr = await tx.user.findFirst({
    where: {
      isActive: true,
      userRoles: { some: { role: { name: { in: ["TMG", "Admin"] } } } },
    },
  });
  return fallbackMgr?.id ?? employeeId;
}

export async function getFinanceProjects(): Promise<
  Result<{ projects: FinanceProjectRow[] }>
> {
  try {
    const auth = await requireFinanceUser();
    if (!auth.ok) return { success: false, error: auth.error };

    const projects = await prisma.project.findMany({
      where: { isActive: true },
      include: {
        client: { select: { name: true } },
        deliveryManager: { select: { id: true, displayName: true } },
        members: {
          where: { isActive: true },
          include: {
            user: { select: { displayName: true } },
            projectRole: { select: { name: true } },
          },
        },
        allocations: {
          where: { isActive: true, allocationStatus: AllocationStatus.PROJECT },
          select: { id: true, employeeId: true, allocationPercentage: true },
        },
      },
      orderBy: { projectCode: "asc" },
    });

    const rows: FinanceProjectRow[] = projects.map((p) => {
      const allocByUser = new Map(
        p.allocations.map((a) => [
          a.employeeId,
          { id: a.id, pct: Number(a.allocationPercentage) },
        ])
      );
      const members: FinanceProjectMember[] = p.members.map((m) => {
        const alloc = allocByUser.get(m.userId);
        return {
          allocationId: alloc?.id ?? null,
          memberId: m.id,
          userId: m.userId,
          name: m.user.displayName,
          roleName: m.projectRole.name,
          allocationPercentage: alloc?.pct ?? 0,
        };
      });
      return {
        id: p.id,
        projectCode: p.projectCode,
        name: p.name,
        clientName: p.client.name,
        deliveryManagerId: p.deliveryManagerId,
        deliveryManagerName: p.deliveryManager?.displayName ?? null,
        members,
        totalAllocated:
          Math.round(
            members.reduce((s, m) => s + m.allocationPercentage, 0) * 100
          ) / 100,
      };
    });

    return { success: true, data: { projects: rows } };
  } catch (error) {
    return { success: false, error: (error as Error).message };
  }
}
```

- [ ] **Step 2: Add the `assignProjectDeliveryManager` action**

Append to `src/actions/finance-project-allocations.ts`:

```ts
export async function assignProjectDeliveryManager(
  input: unknown
): Promise<Result<{ projectId: string }>> {
  try {
    const auth = await requireFinanceUser();
    if (!auth.ok) return { success: false, error: auth.error };
    const { projectId, deliveryManagerId } =
      assignDeliveryManagerSchema.parse(input);

    await prisma.$transaction(async (tx) => {
      const project = await tx.project.findUnique({
        where: { id: projectId },
        select: { deliveryManagerId: true, startDate: true, endDate: true },
      });
      if (!project) throw new Error("Project not found");

      const previousDmId = project.deliveryManagerId;
      if (previousDmId === deliveryManagerId) return;

      // Deactivate the outgoing DM's allocation on this project.
      if (previousDmId) {
        await tx.employeeAllocation.updateMany({
          where: { projectId, employeeId: previousDmId, isActive: true },
          data: { isActive: false },
        });
      }

      await tx.project.update({
        where: { id: projectId },
        data: { deliveryManagerId },
      });

      // Existing members now report to the new DM.
      await tx.employeeAllocation.updateMany({
        where: {
          projectId,
          isActive: true,
          NOT: { employeeId: deliveryManagerId },
        },
        data: { reportingManagerId: deliveryManagerId },
      });

      // Ensure the new DM has a 100%-or-existing allocation on this project.
      const existing = await tx.employeeAllocation.findFirst({
        where: { projectId, employeeId: deliveryManagerId, isActive: true },
      });
      if (!existing) {
        const reportingManagerId = await resolveReportingManagerId(
          tx,
          deliveryManagerId
        );
        await tx.employeeAllocation.create({
          data: {
            employeeId: deliveryManagerId,
            projectId,
            reportingManagerId,
            allocationPercentage: 100,
            allocationStatus: AllocationStatus.PROJECT,
            startDate: project.startDate,
            endDate: project.endDate,
            isActive: true,
          },
        });
      }

      await tx.auditLog.create({
        data: {
          userId: auth.userId,
          entity: "Project",
          entityId: projectId,
          action: "ASSIGN_DELIVERY_MANAGER",
          oldValue: { deliveryManagerId: previousDmId },
          newValue: { deliveryManagerId },
        },
      });
    });

    revalidatePath("/dashboard/finance/allocations");
    return { success: true, data: { projectId } };
  } catch (error) {
    return { success: false, error: (error as Error).message };
  }
}
```

- [ ] **Step 3: Type-check**

Run: `npx tsc --noEmit`
Expected: no errors. (`addProjectMemberSchema`, `setMemberAllocationSchema`, `removeProjectMemberSchema` are imported but unused until Task 6 — if the lint/build flags unused imports as an error, leave them; they are consumed in Task 6 which is committed together in practice. If running tasks strictly independently, add the three actions from Task 6 before type-checking.)

- [ ] **Step 4: Commit**

```bash
git add src/actions/finance-project-allocations.ts
git commit -m "feat: finance project listing + delivery manager assignment action"
```

---

### Task 6: Add / remove member + set member allocation actions

**Files:**
- Modify: `src/actions/finance-project-allocations.ts`

**Interfaces:**
- Consumes: `addProjectMemberSchema`, `setMemberAllocationSchema`, `removeProjectMemberSchema`, `resolveReportingManagerId`.
- Produces:
  - `addProjectMember(input: unknown): Promise<Result<{ projectId: string }>>`
  - `setMemberAllocation(input: unknown): Promise<Result<{ allocationId: string }>>`
  - `removeProjectMember(input: unknown): Promise<Result<{ allocationId: string }>>`

- [ ] **Step 1: Add `addProjectMember`**

Append to `src/actions/finance-project-allocations.ts`:

```ts
export async function addProjectMember(
  input: unknown
): Promise<Result<{ projectId: string }>> {
  try {
    const auth = await requireFinanceUser();
    if (!auth.ok) return { success: false, error: auth.error };
    const data = addProjectMemberSchema.parse(input);

    await prisma.$transaction(async (tx) => {
      const project = await tx.project.findUnique({
        where: { id: data.projectId },
        select: { deliveryManagerId: true, endDate: true },
      });
      if (!project) throw new Error("Project not found");
      if (!project.deliveryManagerId) {
        throw new Error(
          "Assign a Delivery Manager to this project before adding members."
        );
      }

      // ProjectMember is unique on [projectId, userId]; reactivate if present.
      const existingMember = await tx.projectMember.findUnique({
        where: {
          projectId_userId: { projectId: data.projectId, userId: data.userId },
        },
      });
      if (existingMember) {
        await tx.projectMember.update({
          where: { id: existingMember.id },
          data: {
            projectRoleId: data.projectRoleId,
            startDate: new Date(data.startDate),
            isActive: true,
          },
        });
      } else {
        await tx.projectMember.create({
          data: {
            projectId: data.projectId,
            userId: data.userId,
            projectRoleId: data.projectRoleId,
            startDate: new Date(data.startDate),
            isActive: true,
          },
        });
      }

      const existingAlloc = await tx.employeeAllocation.findFirst({
        where: { projectId: data.projectId, employeeId: data.userId, isActive: true },
      });
      if (existingAlloc) {
        await tx.employeeAllocation.update({
          where: { id: existingAlloc.id },
          data: { allocationPercentage: data.allocationPercentage },
        });
      } else {
        await tx.employeeAllocation.create({
          data: {
            employeeId: data.userId,
            projectId: data.projectId,
            reportingManagerId: project.deliveryManagerId,
            allocationPercentage: data.allocationPercentage,
            allocationStatus: AllocationStatus.PROJECT,
            startDate: new Date(data.startDate),
            endDate: project.endDate,
            isActive: true,
          },
        });
      }

      await tx.auditLog.create({
        data: {
          userId: auth.userId,
          entity: "ProjectMember",
          entityId: data.projectId,
          action: "ADD_MEMBER",
          newValue: {
            userId: data.userId,
            allocationPercentage: data.allocationPercentage,
          },
        },
      });
    });

    revalidatePath("/dashboard/finance/allocations");
    revalidatePath("/dashboard/employee/allocations");
    return { success: true, data: { projectId: data.projectId } };
  } catch (error) {
    return { success: false, error: (error as Error).message };
  }
}
```

- [ ] **Step 2: Add `setMemberAllocation`**

Append:

```ts
export async function setMemberAllocation(
  input: unknown
): Promise<Result<{ allocationId: string }>> {
  try {
    const auth = await requireFinanceUser();
    if (!auth.ok) return { success: false, error: auth.error };
    const { allocationId, allocationPercentage } =
      setMemberAllocationSchema.parse(input);

    const alloc = await prisma.employeeAllocation.findUnique({
      where: { id: allocationId },
      select: { allocationPercentage: true },
    });
    if (!alloc) return { success: false, error: "Allocation not found" };

    await prisma.$transaction(async (tx) => {
      await tx.employeeAllocation.update({
        where: { id: allocationId },
        data: { allocationPercentage },
      });
      await tx.auditLog.create({
        data: {
          userId: auth.userId,
          entity: "EmployeeAllocation",
          entityId: allocationId,
          action: "SET_ALLOCATION",
          oldValue: { allocationPercentage: Number(alloc.allocationPercentage) },
          newValue: { allocationPercentage },
        },
      });
    });

    revalidatePath("/dashboard/finance/allocations");
    revalidatePath("/dashboard/employee/allocations");
    return { success: true, data: { allocationId } };
  } catch (error) {
    return { success: false, error: (error as Error).message };
  }
}
```

- [ ] **Step 3: Add `removeProjectMember`**

Append:

```ts
export async function removeProjectMember(
  input: unknown
): Promise<Result<{ allocationId: string }>> {
  try {
    const auth = await requireFinanceUser();
    if (!auth.ok) return { success: false, error: auth.error };
    const { allocationId } = removeProjectMemberSchema.parse(input);

    await prisma.$transaction(async (tx) => {
      const alloc = await tx.employeeAllocation.findUnique({
        where: { id: allocationId },
        select: { employeeId: true, projectId: true },
      });
      if (!alloc || !alloc.projectId) {
        throw new Error("Allocation not found");
      }
      await tx.employeeAllocation.update({
        where: { id: allocationId },
        data: { isActive: false },
      });
      await tx.projectMember.updateMany({
        where: {
          projectId: alloc.projectId,
          userId: alloc.employeeId,
          isActive: true,
        },
        data: { isActive: false },
      });
      await tx.auditLog.create({
        data: {
          userId: auth.userId,
          entity: "ProjectMember",
          entityId: alloc.projectId,
          action: "REMOVE_MEMBER",
          oldValue: { employeeId: alloc.employeeId },
        },
      });
    });

    revalidatePath("/dashboard/finance/allocations");
    revalidatePath("/dashboard/employee/allocations");
    return { success: true, data: { allocationId } };
  } catch (error) {
    return { success: false, error: (error as Error).message };
  }
}
```

- [ ] **Step 4: Type-check + run all tests**

Run: `npx tsc --noEmit && npm test`
Expected: tsc clean; all test suites pass (no new tests here — actions are DB-bound; the Task 4 schema tests already cover the validation surface).

- [ ] **Step 5: Commit**

```bash
git add src/actions/finance-project-allocations.ts
git commit -m "feat: add/remove member and set-allocation finance actions"
```

---

## Phase 3 — UI

### Task 7: Remove DM + team assignment from the project form

**Files:**
- Modify: `src/components/ProjectManagementClient.tsx` (DM `<select>` ~`:485-510`, members section ~`:560-705`, `handleSubmit` payload ~`:197-225`, default form state ~`:55-120`)

**Interfaces:**
- Consumes: `upsertProject` (now accepts no `deliveryManagerId`/`members`).
- Produces: a create/edit form that submits only project fields. The project list cards keep showing the DM (read-only) via `proj.deliveryManager?.displayName`.

- [ ] **Step 1: Drop DM + members from the submit payload**

In `handleSubmit` (around `src/components/ProjectManagementClient.tsx:197`), remove the member-overlap validation that reads `formData.members` and remove `deliveryManagerId` and `members` from the object passed to `upsertProject`. The payload should send: `id?`, `projectCode`, `name`, `description`, `clientId`, `billingModel`, `startDate`, `endDate`, `status`, `isActive`, `activities`.

- [ ] **Step 2: Remove the DM `<select>` and the entire team-members section from the form JSX**

Delete the Delivery Manager field block (the `<select value={formData.deliveryManagerId} ...>` and its label/wrapper) and the team-members editor block (the `formData.members.map(...)` list, the "add member" control, and the "No team members allocated" empty state). Add a short note in their place:

```tsx
<p className="rounded-lg border border-border bg-muted/40 p-3 text-xs text-muted-foreground">
  Delivery Manager and team members are assigned from{" "}
  <span className="font-semibold text-foreground">Finance → Allocations</span>{" "}
  after the project is created.
</p>
```

- [ ] **Step 3: Remove `deliveryManagerId` and `members` from form state**

In the default state and the reset/edit-load helpers (`src/components/ProjectManagementClient.tsx:55-120`), remove the `deliveryManagerId` and `members` keys. Leave the read-only project-list rendering (`proj.deliveryManager?.displayName` at `:345`) untouched.

- [ ] **Step 4: Type-check + lint**

Run: `npx tsc --noEmit && npx eslint src/components/ProjectManagementClient.tsx`
Expected: clean. (If `users`/`projectRoles` props become unused, keep them — they are still passed by the page; prefix with `_` only if eslint errors on unused.)

- [ ] **Step 5: Commit**

```bash
git add src/components/ProjectManagementClient.tsx
git commit -m "feat: project form creates project only; staffing moved to Allocations"
```

---

### Task 8: Project-centric allocation UI + tabs

**Files:**
- Create: `src/components/FinanceProjectAllocationsClient.tsx`
- Create: `src/components/FinanceAllocationsTabs.tsx`
- Modify: `src/app/dashboard/finance/allocations/page.tsx`

**Interfaces:**
- Consumes: `getFinanceProjects`, `assignProjectDeliveryManager`, `addProjectMember`, `setMemberAllocation`, `removeProjectMember`, `FinanceProjectRow`; existing `getFinanceAllocations` + `FinanceAllocationsClient`.
- Produces: a tabbed Allocations page — "By Project" (this task) and "By Employee" (existing client).

- [ ] **Step 1: Build the project-centric client**

Create `src/components/FinanceProjectAllocationsClient.tsx`. It receives `initialProjects: FinanceProjectRow[]`, `users: {id,displayName}[]`, `projectRoles: {id,name}[]`. Render one card per project showing: code, name, client; a Delivery Manager `<select>` wired to `assignProjectDeliveryManager` (on change, `useTransition` + refresh row by re-reading the returned project — simplest: call the action then `router.refresh()`); a member list (name, role, an editable % input committing via `setMemberAllocation`, and a remove button via `removeProjectMember`); and an "Add member" row (user select + role select + start date + % input) wired to `addProjectMember`. Disable the add-member and member controls when `deliveryManagerId` is null, showing the helper text "Assign a Delivery Manager first." Reuse the message-banner, button, and table styling from `src/components/FinanceTimesheetApprovalsClient.tsx` and `src/components/FinanceAllocationsClient.tsx`. Use `useRouter().refresh()` after each successful mutation so server data re-loads (the actions call `revalidatePath`). Keep the file under 300 lines; if it grows past that, extract the per-project card into a `ProjectAllocationCard` sub-component file.

- [ ] **Step 2: Build the tabs wrapper**

Create `src/components/FinanceAllocationsTabs.tsx` (a `"use client"` component) with two tabs — "By Project" and "By Employee" — holding local `useState` for the active tab and rendering `FinanceProjectAllocationsClient` or `FinanceAllocationsClient` accordingly. Match the visual language (rounded pill tabs, `bg-primary text-primary-foreground` active state).

- [ ] **Step 3: Wire the page to fetch both datasets**

Replace `src/app/dashboard/finance/allocations/page.tsx` so it calls `getFinanceProjects()` and `getFinanceAllocations()` in parallel and the `users`/`projectRoles` lookups (mirror `src/app/dashboard/finance/projects/page.tsx:30-37`), then renders `FinanceAllocationsTabs` with `initialProjects`, `initialEmployees`, `users`, `projectRoles`. Keep the existing header/title.

- [ ] **Step 4: Type-check, lint, run all tests**

Run: `npx tsc --noEmit && npx eslint src/components/FinanceProjectAllocationsClient.tsx src/components/FinanceAllocationsTabs.tsx "src/app/dashboard/finance/allocations/page.tsx" && npm test`
Expected: all clean / all pass.

- [ ] **Step 5: Manual verification**

Run: `npm run dev`. As a Finance user: (a) create a project on Finance → Projects with no DM/members; confirm it saves and the list shows "Unassigned". (b) On Finance → Allocations → By Project, assign a DM; confirm the DM gets a 100% allocation (visible on By Employee). (c) Add two members at 60% and 40%; confirm the employee allocations page shows them. (d) Confirm adding a member is blocked until a DM is assigned. (e) On By Employee, over-allocate someone across two projects and confirm "Scale to 100%" still works.
Expected: all behaviors as described; no console errors.

- [ ] **Step 6: Commit**

```bash
git add src/components/FinanceProjectAllocationsClient.tsx src/components/FinanceAllocationsTabs.tsx "src/app/dashboard/finance/allocations/page.tsx"
git commit -m "feat: assign delivery manager and team members from the Allocations page"
```

---

## Self-Review

**Spec coverage:**
- "Project page just creates a project" → Task 7 (form drops DM + members), Task 3 (action accepts bare project). ✓
- "Allocate delivery manager in the allocation page" → Task 5 (`assignProjectDeliveryManager`) + Task 8 (UI). ✓
- "Allocate team members to this project in the allocation page" → Task 6 (`addProjectMember`/`removeProjectMember`/`setMemberAllocation`) + Task 8. ✓
- Nullable-DM enablement + ripple safety → Task 1 (schema/migration) + Task 2 (read-path guards). ✓
- Members require a DM (reporting-manager integrity) → enforced in Task 3 Step 3 and Task 6 Step 1. ✓
- Audit logging on every mutation → Tasks 5/6 each write `auditLog`. ✓
- Existing per-employee "Scale to 100%" preserved → Task 8 keeps `FinanceAllocationsClient` as the "By Employee" tab. ✓

**Type consistency:** `resolveReportingManagerId(tx, employeeId)` has the same signature in `admin.ts` (Task 3) and `finance-project-allocations.ts` (Task 5). `FinanceProjectRow`/`FinanceProjectMember` field names are used identically in Tasks 5 and 8. Schema names (`assignDeliveryManagerSchema`, `addProjectMemberSchema`, `setMemberAllocationSchema`, `removeProjectMemberSchema`) match between Task 4 (definition) and Tasks 5/6 (use).

**Note on duplication:** `resolveReportingManagerId` and `requireFinanceUser` are intentionally re-declared in `finance-project-allocations.ts` because the originals are module-private (`admin.ts` / `finance-allocations.ts`). If a later refactor exports them from a shared `src/lib/finance/` module, collapse the duplicates then — out of scope here to avoid touching unrelated call sites.
