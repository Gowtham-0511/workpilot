"use server";

import { canAccessAction } from "../lib/auth/actionPolicy";
import { leaveDescription } from "../lib/leave/rules";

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
  LeaveStatus, 
  ExpenseStatus,
  NotificationType,
  NotificationStatus
} from "../generated/prisma";
import { z } from "zod";

// Zod schema for delegation
const DelegationSchema = z.object({
  delegatorId: z.string().min(1),
  delegateeId: z.string().min(1),
  fromDate: z.date(),
  toDate: z.date(),
});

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

    // Find the user's role names to check global permissions (like TMG or Admin/VP)
    const [userWithRoles, approverGraph] = await Promise.all([
      prisma.user.findUnique({
        where: { id: userId },
        include: { userRoles: { include: { role: true } } }
      }),
      loadApproverGraph(prisma),
    ]);
    const roles = userWithRoles?.userRoles.map(ur => ur.role.name.toLowerCase()) || [];
    const isTMG = roles.includes("tmg") || roles.includes("admin");
    const isVP = roles.includes("vice president") || roles.includes("admin") || roles.includes("delivery manager");

    // 2. Fetch Timesheets Pending Approval
    // A timesheet is pending if:
    // - There is an active TimesheetApproval record assigned to the approver (or delegators) with status PENDING, OR
    // - The employee logged entries on projects managed by the DM (or delegators)
    const dmProjects = await prisma.project.findMany({
      where: {
        OR: [
          { deliveryManagerId: { in: approverIds } },
          { projectManagerId: { in: approverIds } },
        ],
        isActive: true
      },
      select: { id: true }
    });
    const dmProjectIds = dmProjects.map(p => p.id);

    const pendingTimesheets = await loadPendingTimesheets(userId, undefined, undefined, delegators);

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

    // 3. Fetch Leaves Pending Approval
    // Never show the signed-in user's own leave requests in their approval inbox.
    // Route each request via reporting manager -> next level up -> Admin/HR fallback,
    // plus project DM scope and global Admin/TMG/VP scope for other users' requests.
    const teamAllocations = dmProjectIds.length
      ? await prisma.employeeAllocation.findMany({
          where: {
            projectId: { in: dmProjectIds },
            isActive: true,
            employeeId: { not: userId },
          },
          select: { employeeId: true }
        })
      : [];
    const teamEmployeeIds = Array.from(new Set(teamAllocations.map(a => a.employeeId)));

    const candidateLeaves = await prisma.leaveRequest.findMany({
      where: {
        status: LeaveStatus.PENDING,
        isActive: true,
        employeeId: { not: userId },
      },
      include: {
        employee: { include: { designation: true } },
        leaveType: true
      }
    });

    const pendingLeaves = candidateLeaves.filter((l) => {
      if (l.employeeId === userId) return false;
      const routed = resolveNextApproverFromGraph({
        requesterId: l.employeeId,
        graph: approverGraph,
      });
      if (routed.approverId && approverIds.includes(routed.approverId)) {
        return true;
      }
      if (isTMG || isVP) return true;
      return teamEmployeeIds.includes(l.employeeId);
    });

    const leaveApprovals = pendingLeaves.map(l => ({
      id: l.id,
      type: "Leave",
      employeeName: `${l.employee.firstName} ${l.employee.lastName}`,
      employeeId: l.employeeId,
      details: `${leaveDescription(l.leaveType.name, l.leaveType.code, Number(l.totalDays))}: ${new Date(l.fromDate).toLocaleDateString()} to ${new Date(l.toDate).toLocaleDateString()} (${Number(l.totalDays)} days)`,
      date: l.createdAt,
      priority: "HIGH",
      meta: {
        fromDate: l.fromDate,
        toDate: l.toDate,
        totalDays: Number(l.totalDays),
        reason: l.reason || "No reason specified"
      }
    }));

    // 4. Fetch Expenses Pending Approval (never requester's own)
    const candidateExpenses = await prisma.expense.findMany({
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
    });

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
    let resourceRequestApprovals: any[] = [];
    if (isTMG) {
      const pendingResourceRequests = await prisma.resourceRequest.findMany({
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
      });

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
      const pendingReleases = await prisma.employeeAllocation.findMany({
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
      });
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

    if (type === "Leave") {
      const leave = await prisma.leaveRequest.findUnique({
        where: { id },
        select: { id: true, employeeId: true },
      });
      if (!leave) {
        return { success: false, error: "Leave request not found", statusCode: 404 };
      }
      assertNotSelfApproval(leave.employeeId, currentApproverId);
      await assertCanActOnEmployeeRequest(currentUser, leave.employeeId);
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
      if (type === "Leave") {
        const statusVal = action === "APPROVE" ? LeaveStatus.APPROVED : LeaveStatus.REJECTED;
        await tx.leaveRequest.update({
          where: { id },
          data: {
            status: statusVal,
            approvedById: currentApproverId
          }
        });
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
    const authorizedUser = await requireActionAccess("approvals");
    if (delegatorId !== authorizedUser.id) throw new Error("Forbidden");

    const delegation = await prisma.approvalDelegation.create({
      data: {
        delegatorId,
        delegateeId,
        fromDate: new Date(fromDate),
        toDate: new Date(toDate)
      }
    });

    return { success: true, data: delegation };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

/**
 * Fetch logs of past approvals
 */
export async function getApprovalHistory(userId: string) {
  try {
    const authorizedUser = await requireActionAccess("approvals");
    if (userId !== authorizedUser.id) throw new Error("Forbidden");

    const logs = await prisma.auditLog.findMany({
      where: {
        userId: userId,
        action: { in: ["APPROVE", "REJECT"] }
      },
      orderBy: { createdAt: "desc" }
    });

    return { success: true, data: logs };
  } catch (error: any) {
    return { success: false, error: error.message };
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

