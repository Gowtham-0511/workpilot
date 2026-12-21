"use server";

import { canAccessAction } from "../lib/auth/actionPolicy";
import { formatDayCount, leaveDescription } from "../lib/leave/rules";
import { decideLeave, readPendingLeavesForApprover, resolveLeaveApprover } from "../lib/leave/approvalRepository";

import { loadPendingTimesheets, actOnTimesheet, requireTimesheetApprovalAccess } from "../lib/timesheets/approvalService";
import { requireActionAccess } from "../lib/auth/actionAuthorization";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "../lib/auth";
import {
  assertNotSelfApproval,
  getApprovalErrorStatus,
  loadApproverGraph,
  resolveNextApproverFromGraph,
  resolveNextApproverId,
} from "../lib/approvals/routing";
import { prisma } from "../lib/prisma";
import { 
  AllocationStatus, 
  ApprovalStatus, 
  TimesheetStatus, 
  ExpenseStatus,
  NotificationType,
  NotificationStatus
} from "../generated/prisma";
import { delegationSchema, delegationWindow, rangesOverlap } from "../lib/approvals/delegationRules";
import { loadApprovalHistory } from "../lib/approvals/historyService";

/**
 * Helper to get active delegatees or who delegated to the current user
 */
export async function getActiveDelegations(userId: string) {
    const authorizedUser = await requireTimesheetApprovalAccess();
    if (userId !== authorizedUser.id) throw new Error("Forbidden");

  const now = new Date();
  // People who have delegated their approval power to `userId`
  const delegatedToMe = await prisma.approvalDelegation.findMany({
    where: {
      delegateeId: userId,
      isActive: true,
      fromDate: { lte: now },
      toDate: { gte: now }
    }
  });

  return delegatedToMe.map(d => d.delegatorId);
}

/**
 * Fetch all pending approvals for a user (combining Timesheets, Leaves, Expenses, Requests, Releases)
 */
export async function getPendingApprovals(userId: string) {
  try {
    const authorizedUser = await requireTimesheetApprovalAccess();
    if (userId !== authorizedUser.id) throw new Error("Forbidden");

    const now = new Date();

    // 1. Resolve all approvers (the user themselves + any delegators)
    const delegators = await getActiveDelegations(userId);
    const approverIds = [userId, ...delegators];

    // Everything below depends only on the approver ids, so it loads together:
    // the user's roles (global permissions like TMG or Admin/VP), the approver
    // graph, the DM's projects, pending timesheets, leaves and expenses.
    const [userWithRoles, approverGraph, dmProjects, pendingTimesheets, pendingLeaves, candidateExpenses] = await Promise.all([
      prisma.user.findUnique({
        where: { id: userId },
        include: { userRoles: { include: { role: true } } }
      }),
      loadApproverGraph(prisma),
      prisma.project.findMany({
        where: {
          OR: [
            { deliveryManagerId: { in: approverIds } },
            { projectManagerId: { in: approverIds } },
          ],
          isActive: true
        },
        select: { id: true }
      }),
      loadPendingTimesheets(userId, undefined, undefined, delegators),
      // Leave requests go to the employee's current reporting manager (or
      // their delegate), never to the employee and never company-wide.
      resolveLeaveApprover(userId).then(readPendingLeavesForApprover),
      // Expenses pending approval (never the requester's own)
      prisma.expense.findMany({
        where: {
          status: ExpenseStatus.PENDING,
          isActive: true,
          employeeId: { not: userId },
        },
        include: {
          employee: true,
          project: true,
          currency: true
        }
      }),
    ]);
    const roles = userWithRoles?.userRoles.map(ur => ur.role.name.toLowerCase()) || [];
    const isTMG = roles.includes("tmg") || roles.includes("admin");
    const isVP = roles.includes("vice president") || roles.includes("admin") || roles.includes("delivery manager");

    // 2. Fetch Timesheets Pending Approval
    // A timesheet is pending if:
    // - There is an active TimesheetApproval record assigned to the approver (or delegators) with status PENDING, OR
    // - The employee logged entries on projects managed by the DM (or delegators)
    const dmProjectIds = dmProjects.map(p => p.id);

    const timesheetApprovals = pendingTimesheets
      .filter(t => t.employeeId !== userId)
      .map(t => {
      // The shared service has already filtered entries to this approver's authority.
      const filteredEntries = t.days.flatMap(day => day.entries.map(entry => ({
        id: entry.id,
        date: day.workDate,
        projectId: entry.projectId,
        projectName: entry.project.name,
        projectCode: entry.project.projectCode,
        activityName: entry.projectActivity.name,
        hours: Number(entry.hours),
        description: entry.description,
      })));

      const totalHours = filteredEntries.reduce((sum, entry) => sum + entry.hours, 0);

      return {
        id: t.id,
        type: "Timesheet",
        employeeName: `${t.employee.firstName} ${t.employee.lastName}`,
        employeeId: t.employeeId,
        details: `Week: ${new Date(t.weekStart).toLocaleDateString()} - ${totalHours} hrs for approval`,
        date: t.submittedAt || t.updatedAt,
        priority: "MEDIUM",
        meta: {
          entries: filteredEntries,
          totalHours: totalHours,
          weekStart: t.weekStart
        }
      };
    }).filter(t => t.meta.entries.length > 0);

    // 3. Leave requests (loaded above)

    const leaveApprovals = pendingLeaves.map(l => ({
      id: l.id,
      type: "Leave",
      employeeName: `${l.employee.firstName} ${l.employee.lastName}`,
      employeeId: l.employeeId,
      details: `${leaveDescription(l.leaveType.name, l.leaveType.code, Number(l.totalDays))}: ${new Date(l.fromDate).toLocaleDateString()} to ${new Date(l.toDate).toLocaleDateString()} (${formatDayCount(Number(l.totalDays))})`,
      date: l.createdAt,
      priority: "HIGH",
      meta: {
        fromDate: l.fromDate,
        toDate: l.toDate,
        totalDays: Number(l.totalDays),
        reason: l.reason || "No reason specified"
      }
    }));

    // 4. Expenses pending approval (loaded above)

    const pendingExpenses = candidateExpenses.filter((e) => {
      if (e.employeeId === userId) return false;
      const candidateIds = e.project
        ? [e.project.projectManagerId, e.project.deliveryManagerId]
        : [];
      const routed = resolveNextApproverFromGraph({
        requesterId: e.employeeId,
        graph: approverGraph,
        candidateApproverIds: candidateIds,
      });
      if (routed.approverId && approverIds.includes(routed.approverId)) {
        return true;
      }
      if (e.projectId && dmProjectIds.includes(e.projectId)) return true;
      return isTMG || isVP;
    });

    const expenseApprovals = pendingExpenses.map(e => ({
      id: e.id,
      type: "Expense",
      employeeName: `${e.employee.firstName} ${e.employee.lastName}`,
      employeeId: e.employeeId,
      details: `${e.expenseType} claim for project ${e.project?.name || "N/A"}: ${e.currency.symbol}${Number(e.amount)}`,
      date: e.expenseDate,
      priority: "LOW",
      meta: {
        amount: Number(e.amount),
        currency: e.currency.code,
        type: e.expenseType,
        description: e.description || "N/A"
      }
    }));

    // 5. Fetch Resource Requests Pending Approval (Only for TMG / Admins, never own)
    const [pendingResourceRequests, pendingReleases] = isTMG
      ? await Promise.all([
          prisma.resourceRequest.findMany({
            where: {
              status: ApprovalStatus.PENDING,
              isActive: true,
              requestedById: { not: userId },
            },
            include: {
              project: true,
              designation: true,
              requestedBy: true
            }
          }),
          prisma.employeeAllocation.findMany({
            where: {
              allocationStatus: AllocationStatus.PROJECT,
              isActive: true,
              endDate: { gte: now },
              employeeId: { not: userId },
            },
            include: {
              employee: true,
              project: true
            }
          }),
        ])
      : [[], []];

    let resourceRequestApprovals: any[] = [];
    if (isTMG) {
      resourceRequestApprovals = pendingResourceRequests.map(r => ({
        id: r.id,
        type: "Resource Request",
        employeeName: `${r.requestedBy.firstName} ${r.requestedBy.lastName} (DM)`,
        employeeId: r.requestedById,
        details: `Need ${r.quantity}x ${r.designation.name} for ${r.project.name}`,
        date: r.createdAt,
        priority: r.priority,
        meta: {
          project: r.project.name,
          designation: r.designation.name,
          quantity: r.quantity,
          experience: r.experienceYears
        }
      }));
    }

    // 6. Fetch Employee Release Requests (Only for TMG / Admins, never own)
    let releaseApprovals: any[] = [];
    if (isTMG) {
      // Filter allocations scheduled to release in next 30 days as releases
      const thirtyDays = new Date();
      thirtyDays.setDate(thirtyDays.getDate() + 30);

      releaseApprovals = pendingReleases
        .filter(a => a.endDate && a.endDate <= thirtyDays)
        .map(a => ({
          id: a.id,
          type: "Employee Release",
          employeeName: `${a.employee.firstName} ${a.employee.lastName}`,
          employeeId: a.employeeId,
          details: `Release from ${a.project?.name || "Project"} on ${new Date(a.endDate!).toLocaleDateString()}`,
          date: a.createdAt,
          priority: "MEDIUM",
          meta: {
            projectId: a.projectId,
            projectName: a.project?.name || "N/A",
            releaseDate: a.endDate,
            reason: "Project allocation completed"
          }
        }));
    }

    // Combine all into a Universal Inbox list
    return {
      success: true,
      data: [
        ...timesheetApprovals,
        ...leaveApprovals,
        ...expenseApprovals,
        ...resourceRequestApprovals,
        ...releaseApprovals
      ]
    };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

async function assertCanActOnEmployeeRequest(
  currentUser: NonNullable<Awaited<ReturnType<typeof getCurrentUser>>>,
  requesterId: string,
  candidateApproverIds: readonly (string | null | undefined)[] = []
): Promise<void> {
  if (canAccessAction(currentUser, "approvals")) return;

  const now = new Date();
  const [delegations, resolvedApproverId, managedTeam] = await Promise.all([
    prisma.approvalDelegation.findMany({
      where: {
        delegateeId: currentUser.id,
        isActive: true,
        fromDate: { lte: now },
        toDate: { gte: now },
      },
      select: { delegatorId: true },
    }),
    resolveNextApproverId(prisma, requesterId, candidateApproverIds),
    prisma.employeeAllocation.findFirst({
      where: {
        employeeId: requesterId,
        isActive: true,
        project: {
          isActive: true,
          OR: [{ deliveryManagerId: currentUser.id }, { projectManagerId: currentUser.id }],
        },
      },
      select: { id: true },
    }),
  ]);

  const actorIds = new Set([currentUser.id, ...delegations.map((d) => d.delegatorId)]);
  if ((resolvedApproverId && actorIds.has(resolvedApproverId)) || managedTeam) {
    return;
  }

  throw new Error("Forbidden");
}

/**
 * Handle individual approval/rejection action
 */
export async function submitApprovalAction(
  id: string,
  type: string,
  action: "APPROVE" | "REJECT",
  comments?: string,
  approverId?: string
): Promise<{ success: boolean; error?: string; statusCode?: number }> {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return { success: false, error: "Unauthorized", statusCode: 401 };
    }
    if (approverId && approverId !== currentUser.id) {
      return { success: false, error: "Forbidden", statusCode: 403 };
    }

    const currentApproverId = currentUser.id;

    if (type === "Timesheet") {
      const header = await prisma.timesheetHeader.findUnique({
        where: { id },
        select: { employeeId: true },
      });
      if (!header) {
        return { success: false, error: "Timesheet not found", statusCode: 404 };
      }
      assertNotSelfApproval(header.employeeId, currentApproverId);
      await requireTimesheetApprovalAccess();
      await actOnTimesheet(id, currentApproverId, action, comments);
      revalidatePath("/dashboard/approvals");
      revalidatePath("/dashboard/approval-workspace/approvals");
      return { success: true };
    }

    let leaveApprover: Awaited<ReturnType<typeof resolveLeaveApprover>> | null = null;
    if (type === "Leave") {
      const leave = await prisma.leaveRequest.findUnique({
        where: { id },
        select: { id: true, employeeId: true },
      });
      if (!leave) {
        return { success: false, error: "Leave request not found", statusCode: 404 };
      }
      assertNotSelfApproval(leave.employeeId, currentApproverId);
      // Authority (reporting manager or delegate) is enforced by decideLeave below.
      leaveApprover = await resolveLeaveApprover(currentApproverId);
    } else if (type === "Expense") {
      const expense = await prisma.expense.findUnique({
        where: { id },
        select: {
          id: true,
          employeeId: true,
          project: { select: { projectManagerId: true, deliveryManagerId: true } },
        },
      });
      if (!expense) {
        return { success: false, error: "Expense not found", statusCode: 404 };
      }
      assertNotSelfApproval(expense.employeeId, currentApproverId);
      const candidates = expense.project
        ? [expense.project.projectManagerId, expense.project.deliveryManagerId]
        : [];
      await assertCanActOnEmployeeRequest(currentUser, expense.employeeId, candidates);
    } else if (type === "Resource Request") {
      const req = await prisma.resourceRequest.findUnique({
        where: { id },
        select: { id: true, requestedById: true },
      });
      if (!req) {
        return { success: false, error: "Resource request not found", statusCode: 404 };
      }
      assertNotSelfApproval(req.requestedById, currentApproverId);
      await requireActionAccess("approvals");
    } else if (type === "Employee Release") {
      const alloc = await prisma.employeeAllocation.findUnique({
        where: { id },
        select: { id: true, employeeId: true },
      });
      if (!alloc) {
        return { success: false, error: "Allocation not found", statusCode: 404 };
      }
      assertNotSelfApproval(alloc.employeeId, currentApproverId);
      await requireActionAccess("approvals");
    } else {
      return { success: false, error: "Unsupported approval type", statusCode: 400 };
    }

    await prisma.$transaction(async (tx) => {
      // Timesheet actions are handled by the shared scoped service above.
      if (type === "Leave" && leaveApprover) {
        await decideLeave(tx, { leaveId: id, actorId: currentApproverId, approver: leaveApprover, action, comments });
      }

      // 3. Process Expense
      else if (type === "Expense") {
        const statusVal = action === "APPROVE" ? ExpenseStatus.APPROVED : ExpenseStatus.REJECTED;
        await tx.expense.update({
          where: { id },
          data: { status: statusVal }
        });
      }

      // 4. Process Resource Request
      else if (type === "Resource Request") {
        const statusVal = action === "APPROVE" ? ApprovalStatus.APPROVED : ApprovalStatus.REJECTED;
        await tx.resourceRequest.update({
          where: { id },
          data: { status: statusVal }
        });
      }

      // 5. Process Employee Release
      else if (type === "Employee Release") {
        if (action === "APPROVE") {
          // Release: Set current allocation inactive, change status to BENCH
          const allocation = await tx.employeeAllocation.findUnique({
            where: { id }
          });

          if (allocation) {
            await tx.employeeAllocation.update({
              where: { id },
              data: {
                isActive: false,
                allocationStatus: AllocationStatus.RELEASED
              }
            });

            // Check if employee has any other active project allocations
            const activeProjectAllocations = await tx.employeeAllocation.findMany({
              where: {
                employeeId: allocation.employeeId,
                isActive: true,
                allocationStatus: AllocationStatus.PROJECT,
                id: { not: allocation.id }
              }
            });

            if (activeProjectAllocations.length === 0) {
              const benchManagerId =
                (await resolveNextApproverId(tx, allocation.employeeId, [currentApproverId])) ??
                currentApproverId;

              // Create bench allocation
              await tx.employeeAllocation.create({
                data: {
                  employeeId: allocation.employeeId,
                  reportingManagerId: benchManagerId,
                  allocationPercentage: 100,
                  allocationStatus: AllocationStatus.BENCH,
                  startDate: new Date(),
                  isActive: true
                }
              });

              // Update employee bench status details
              await tx.user.update({
                where: { id: allocation.employeeId },
                data: {
                  benchStatus: "AVAILABLE",
                  benchStartDate: new Date()
                }
              });
            }
          }
        } else {
          // Reject release: keep allocation active
          await tx.employeeAllocation.update({
            where: { id },
            data: { endDate: null }
          });
        }
      }

      // Create Audit Log
      await tx.auditLog.create({
        data: {
          userId: currentApproverId,
          entity: type,
          entityId: id,
          action: action,
          newValue: { comment: comments }
        }
      });
    });

    revalidatePath("/dashboard/approvals");
    revalidatePath("/dashboard/employee/leave");
    revalidatePath("/dashboard/finance/leave-approvals");
    return { success: true };
  } catch (error: unknown) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to process approval",
      statusCode: getApprovalErrorStatus(error, 400),
    };
  }
}

/**
 * Submit bulk approval actions
 */
export async function submitBulkApprovals(
  items: { id: string; type: string }[],
  action: "APPROVE" | "REJECT",
  approverId: string
): Promise<{ success: boolean; error?: string; statusCode?: number }> {
  try {
    const authorizedUser = await requireTimesheetApprovalAccess();
    if (approverId && approverId !== authorizedUser.id) {
      return { success: false, error: "Forbidden", statusCode: 403 };
    }

    for (const item of items) {
      const result = await submitApprovalAction(item.id, item.type, action, "Bulk approved", approverId);
      if (!result.success) {
        return {
          success: false,
          error: result.error || "Approval failed.",
          statusCode: result.statusCode ?? getApprovalErrorStatus(result.error, 400),
        };
      }
    }
    return { success: true };
  } catch (error: unknown) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Bulk approval failed.",
      statusCode: getApprovalErrorStatus(error, 400),
    };
  }
}

/**
 * Configure approval delegation
 */
export async function delegateApprovals(
  delegatorId: string,
  delegateeId: string,
  fromDate: string,
  toDate: string
) {
  try {
    // Any signed-in employee first; approval duties (role, reports, delegation) next.
    await requireActionAccess("employee");
    const authorizedUser = await requireTimesheetApprovalAccess();
    if (delegatorId !== authorizedUser.id) throw new Error("Forbidden");

    const parsed = delegationSchema.safeParse({ delegatorId, delegateeId, fromDate, toDate });
    if (!parsed.success) return { success: false, error: parsed.error.issues[0]?.message ?? "Invalid delegation" };
    const window = delegationWindow(parsed.data);

    const [delegatee, existing] = await Promise.all([
      prisma.user.findFirst({
        where: { id: parsed.data.delegateeId, isActive: true, status: { notIn: ["INACTIVE", "TERMINATED"] } },
        select: { id: true },
      }),
      prisma.approvalDelegation.findMany({
        where: { delegatorId, isActive: true, toDate: { gte: window.fromDate } },
        select: { fromDate: true, toDate: true },
      }),
    ]);
    if (!delegatee) return { success: false, error: "Select an active colleague to delegate to" };
    if (existing.some((rule) => rangesOverlap(rule, window))) {
      return { success: false, error: "You already have a delegation covering part of these dates" };
    }

    const delegation = await prisma.$transaction(async (tx) => {
      const created = await tx.approvalDelegation.create({
        data: { delegatorId, delegateeId: parsed.data.delegateeId, ...window },
      });
      await tx.auditLog.create({
        data: {
          userId: delegatorId,
          entity: "ApprovalDelegation",
          entityId: created.id,
          action: "CREATE",
          newValue: { delegateeId: created.delegateeId, fromDate: parsed.data.fromDate, toDate: parsed.data.toDate },
        },
      });
      return created;
    });

    revalidatePath("/dashboard/approvals/delegation");
    return { success: true, data: delegation };
  } catch (error: unknown) {
    return { success: false, error: error instanceof Error ? error.message : "Failed to create delegation" };
  }
}

/**
 * Fetch logs of past approvals
 */
export async function getApprovalHistory(userId: string) {
  try {
    // Any signed-in employee first; approval duties (role, reports, delegation) next.
    await requireActionAccess("employee");
    const authorizedUser = await requireTimesheetApprovalAccess();
    if (userId !== authorizedUser.id) throw new Error("Forbidden");

    return { success: true, data: await loadApprovalHistory(userId) };
  } catch (error: unknown) {
    return { success: false, error: error instanceof Error ? error.message : "Failed to load approval history" };
  }
}

/**
 * Fetch complete weekly timesheet data for manager review & approval
 */
export async function getTimesheetReviewData(employeeId: string, weekStart: string) {
  try {
    await requireActionAccess("approvals");

    const { getTimesheetForWeek } = await import("./employee");
    const res = await getTimesheetForWeek(employeeId, weekStart);
    return res;
  } catch (error: any) {
    console.error("getTimesheetReviewData error:", error);
    return { success: false, error: error.message || "Failed to load timesheet review data" };
  }
}

