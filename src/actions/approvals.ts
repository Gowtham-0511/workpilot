"use server";

import { leaveDescription } from "../lib/leave/rules";

import { requireActionAccess } from "../lib/auth/actionAuthorization";

import { revalidatePath } from "next/cache";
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
    const authorizedUser = await requireActionAccess("approvals");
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
    const authorizedUser = await requireActionAccess("approvals");
    if (userId !== authorizedUser.id) throw new Error("Forbidden");

    const now = new Date();

    // 1. Resolve all approvers (the user themselves + any delegators)
    const delegators = await getActiveDelegations(userId);
    const approverIds = [userId, ...delegators];

    // Find the user's role names to check global permissions (like TMG or Admin/VP)
    const userWithRoles = await prisma.user.findUnique({
      where: { id: userId },
      include: { userRoles: { include: { role: true } } }
    });
    const roles = userWithRoles?.userRoles.map(ur => ur.role.name.toLowerCase()) || [];
    const isTMG = roles.includes("tmg") || roles.includes("admin");
    const isVP = roles.includes("vice president") || roles.includes("admin") || roles.includes("delivery manager");

    // 2. Fetch Timesheets Pending Approval
    // A timesheet is pending if:
    // - There is an active TimesheetApproval record assigned to the approver (or delegators) with status PENDING, OR
    // - The employee logged entries on projects managed by the DM (or delegators)
    const dmProjects = await prisma.project.findMany({
      where: {
        deliveryManagerId: { in: approverIds },
        isActive: true
      },
      select: { id: true }
    });
    const dmProjectIds = dmProjects.map(p => p.id);

    const pendingTimesheets = await prisma.timesheetHeader.findMany({
      where: {
        status: TimesheetStatus.SUBMITTED,
        isActive: true,
        employeeId: { notIn: approverIds },
        OR: [
          {
            approvals: {
              some: {
                approverId: { in: approverIds },
                status: ApprovalStatus.PENDING,
                isActive: true,
              }
            }
          },
          {
            days: {
              some: {
                entries: {
                  some: {
                    projectId: { in: dmProjectIds },
                    approvalStatus: ApprovalStatus.PENDING
                  }
                }
              }
            }
          }
        ]
      },
      include: {
        employee: { include: { designation: true } },
        approvals: {
          where: {
            approverId: { in: approverIds },
            status: ApprovalStatus.PENDING,
            isActive: true,
          }
        },
        days: {
          include: {
            entries: {
              include: { project: true, projectActivity: true }
            }
          }
        }
      }
    });

    const timesheetApprovals = pendingTimesheets.map(t => {
      const isDirectApprover = t.approvals && t.approvals.length > 0;
      // Find entries that belong to this DM's projects or all entries if assigned as header approver
      const filteredEntries: any[] = [];
      t.days.forEach(d => {
        d.entries.forEach(e => {
          const isManagedProject = e.projectId && dmProjectIds.includes(e.projectId);
          if ((isDirectApprover || isManagedProject) && e.approvalStatus === ApprovalStatus.PENDING) {
            filteredEntries.push({
              id: e.id,
              date: d.workDate,
              projectId: e.projectId,
              projectName: e.project?.name || "Project",
              projectCode: e.project?.projectCode || "SYS",
              activityName: e.projectActivity?.name || "Activity",
              hours: Number(e.hours),
              description: e.description
            });
          }
        });
      });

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
    // Standard Leave Requests: DM or reporting managers can approve, TMG/Admin can view/approve globally
    const teamAllocations = await prisma.employeeAllocation.findMany({
      where: {
        projectId: { in: dmProjectIds },
        isActive: true
      },
      select: { employeeId: true }
    });
    const teamEmployeeIds = Array.from(new Set(teamAllocations.map(a => a.employeeId)));

    const pendingLeaves = await prisma.leaveRequest.findMany({
      where: {
        status: LeaveStatus.PENDING,
        isActive: true,
        employeeId: isTMG || isVP ? undefined : { in: teamEmployeeIds }
      },
      include: {
        employee: { include: { designation: true } },
        leaveType: true
      }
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

    // 4. Fetch Expenses Pending Approval
    // Pending expenses on DM projects
    const pendingExpenses = await prisma.expense.findMany({
      where: {
        status: ExpenseStatus.PENDING,
        isActive: true,
        projectId: { in: dmProjectIds }
      },
      include: {
        employee: true,
        project: true,
        currency: true
      }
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

    // 5. Fetch Resource Requests Pending Approval (Only for TMG / Admins)
    let resourceRequestApprovals: any[] = [];
    if (isTMG) {
      const pendingResourceRequests = await prisma.resourceRequest.findMany({
        where: {
          status: ApprovalStatus.PENDING,
          isActive: true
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

    // 6. Fetch Employee Release Requests (Only for TMG / Admins)
    // In our system, employee releases can be fetched from allocations that are pending TMG confirmation to return to BENCH.
    // For demo/UX purposes, releases are simulated or fetched from active release requests.
    // Let's check employee allocations ending soon, or look at allocations flagged.
    // We will query active allocations that have ending dates set.
    let releaseApprovals: any[] = [];
    if (isTMG) {
      const pendingReleases = await prisma.employeeAllocation.findMany({
        where: {
          allocationStatus: AllocationStatus.PROJECT,
          isActive: true,
          endDate: { gte: now }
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

/**
 * Handle individual approval/rejection action
 */
export async function submitApprovalAction(
  id: string,
  type: string,
  action: "APPROVE" | "REJECT",
  comments?: string,
  approverId?: string
) {
  try {
    const authorizedUser = await requireActionAccess("approvals");
    if (approverId && approverId !== authorizedUser.id) throw new Error("Forbidden");

    const currentApproverId = authorizedUser.id;

    await prisma.$transaction(async (tx) => {
      // 1. Process Timesheet
      if (type === "Timesheet") {
        const header = await tx.timesheetHeader.findUnique({
          where: { id },
          include: { days: { include: { entries: true } } }
        });

        if (!header) throw new Error("Timesheet not found");

        // Resolve DM projects for the approver
        const dmProjects = await tx.project.findMany({
          where: { deliveryManagerId: currentApproverId, isActive: true },
          select: { id: true }
        });
        const dmProjIds = dmProjects.map(p => p.id);

        // Update entries belonging to the DM's projects
        const statusVal = action === "APPROVE" ? ApprovalStatus.APPROVED : ApprovalStatus.REJECTED;

        for (const day of header.days) {
          for (const entry of day.entries) {
            if (entry.projectId && dmProjIds.includes(entry.projectId) && entry.approvalStatus === ApprovalStatus.PENDING) {
              await tx.timesheetEntry.update({
                where: { id: entry.id },
                data: { approvalStatus: statusVal }
              });

              await tx.timesheetApproval.create({
                data: {
                  timesheetEntryId: entry.id,
                  approverId: currentApproverId,
                  status: statusVal,
                  comments,
                  approvedAt: new Date()
                }
              });
            }
          }
        }

        // Check if all entries are processed to update the header status
        const refreshedHeader = await tx.timesheetHeader.findUnique({
          where: { id },
          include: { days: { include: { entries: true } } }
        });

        if (refreshedHeader) {
          const allEntries: any[] = [];
          refreshedHeader.days.forEach(d => allEntries.push(...d.entries));
          const allApproved = allEntries.every(e => e.approvalStatus === ApprovalStatus.APPROVED);
          const anyRejected = allEntries.some(e => e.approvalStatus === ApprovalStatus.REJECTED);

          let finalStatus: TimesheetStatus = TimesheetStatus.PARTIALLY_APPROVED;
          if (allApproved) finalStatus = TimesheetStatus.APPROVED;
          else if (anyRejected) finalStatus = TimesheetStatus.REJECTED;

          await tx.timesheetHeader.update({
            where: { id },
            data: { status: finalStatus }
          });
        }
      }

      // 2. Process Leave Request
      else if (type === "Leave") {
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
              // Create bench allocation
              await tx.employeeAllocation.create({
                data: {
                  employeeId: allocation.employeeId,
                  reportingManagerId: currentApproverId,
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
    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

/**
 * Submit bulk approval actions
 */
export async function submitBulkApprovals(
  items: { id: string; type: string }[],
  action: "APPROVE" | "REJECT",
  approverId: string
) {
  try {
    const authorizedUser = await requireActionAccess("approvals");
    if (approverId && approverId !== authorizedUser.id) throw new Error("Forbidden");

    for (const item of items) {
      await submitApprovalAction(item.id, item.type, action, "Bulk approved", approverId);
    }
    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message };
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

