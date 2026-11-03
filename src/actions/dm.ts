"use server";

import { requireActionAccess } from "../lib/auth/actionAuthorization";

import { revalidatePath } from "next/cache";
import { prisma } from "../lib/prisma";
import {
  AllocationStatus,
  ApprovalStatus,
  TimesheetStatus,
  ProjectStatus,
  BillingModel,
  NotificationType,
  NotificationStatus,
} from "../generated/prisma";
import { z } from "zod";
import { getTimesheetStartDate } from "@/lib/settings";
import { assignDeliveryProjectTask } from "../lib/tasks/service";
import { loadDeliveryReport } from "../lib/reports/service";

// Validations
const ResourceRequestSchema = z.object({
  projectId: z.string().min(1, "Project is required"),
  designationId: z.string().min(1, "Role is required"),
  quantity: z.number().int().min(1, "Quantity must be at least 1"),
  experienceYears: z.number().int().min(0, "Experience years must be non-negative"),
  requestedById: z.string().min(1, "Requesting manager is required"),
  priority: z.enum(["HIGH", "MEDIUM", "LOW"]),
});

const ReleaseResourceSchema = z.object({
  employeeId: z.string().min(1, "Employee is required"),
  projectId: z.string().min(1, "Project is required"),
  releaseDate: z.string().min(1, "Release date is required"),
  reason: z.string().min(1, "Reason is required"),
});

/**
 * Get dashboard overview metrics for a Delivery Manager
 */
export async function getDMDashboardData(dmId: string) {
  try {
    const authorizedUser = await requireActionAccess("approvals");
    if (dmId !== authorizedUser.id) throw new Error("Forbidden");

    // 1. Get assigned projects
    const projects = await prisma.project.findMany({
      where: {
        deliveryManagerId: dmId,
        isActive: true,
      },
    });

    const totalProjects = projects.length;
    const activeProjects = projects.filter(p => p.status === ProjectStatus.ACTIVE).length;

    const projectIds = projects.map(p => p.id);

    // 2. Team Size (Unique active team members allocated to these projects excluding the DM themselves)
    const activeAllocations = await prisma.employeeAllocation.findMany({
      where: {
        projectId: { in: projectIds },
        isActive: true,
        allocationStatus: AllocationStatus.PROJECT,
      },
      select: {
        employeeId: true,
      },
    });
    // Exclude the DM themselves from their own approval/reminder queue to avoid self-approval
    const uniqueEmployeeIds = Array.from(
      new Set(activeAllocations.map((a) => a.employeeId).filter((id) => id !== dmId))
    );
    const teamSize = uniqueEmployeeIds.length;

    // 3. Pending Timesheets count
    // Count distinct submitted timesheet headers from allocated team members (excluding DM themselves)
    const pendingTimesheetsCount = await prisma.timesheetHeader.count({
      where: {
        status: TimesheetStatus.SUBMITTED,
        isActive: true,
        employeeId: { in: uniqueEmployeeIds },
        days: {
          some: {
            isActive: true,
            entries: {
              some: {
                projectId: { in: projectIds },
                approvalStatus: ApprovalStatus.PENDING,
                isActive: true,
              },
            },
          },
        },
      },
    });

    // Overdue Timesheets count from common resolution logic:
    const overdueRes = await getDMOverdueTimesheets(dmId);
    const overdueTimesheetsCount = overdueRes.success && overdueRes.data ? overdueRes.data.length : 0;

    // 4. Pending Resource Requests count
    const pendingRequestsCount = await prisma.resourceRequest.count({
      where: {
        projectId: { in: projectIds },
        status: ApprovalStatus.PENDING,
        isActive: true,
      },
    });

    // 5. Employees Releasing (Active allocations ending in next 30 days)
    const thirtyDaysFromNow = new Date();
    thirtyDaysFromNow.setDate(thirtyDaysFromNow.getDate() + 30);
    const employeesReleasingCount = await prisma.employeeAllocation.count({
      where: {
        projectId: { in: projectIds },
        isActive: true,
        allocationStatus: AllocationStatus.PROJECT,
        endDate: {
          gte: new Date(),
          lte: thirtyDaysFromNow,
        },
      },
    });

    // 6. Utilization % calculation: Avg allocation of all members across the DM's projects
    const allocationsForUtilization = await prisma.employeeAllocation.findMany({
      where: {
        projectId: { in: projectIds },
        isActive: true,
        allocationStatus: AllocationStatus.PROJECT,
      },
      select: {
        allocationPercentage: true,
      },
    });
    const totalAllocPercent = allocationsForUtilization.reduce((sum, item) => sum + Number(item.allocationPercentage || 0), 0);
    const avgUtilization = allocationsForUtilization.length > 0 ? Math.round(totalAllocPercent / allocationsForUtilization.length) : 0;

    // 7. Project Status Overview list
    const projectStatusOverview = projects.map(p => ({
      id: p.id,
      name: p.name,
      status: p.status,
    }));

    return {
      success: true,
      data: {
        totalProjects,
        activeProjects,
        teamSize,
        pendingTimesheets: pendingTimesheetsCount,
        overdueTimesheets: overdueTimesheetsCount,
        pendingResourceRequests: pendingRequestsCount,
        employeesReleasing: employeesReleasingCount,
        utilizationPercentage: avgUtilization,
        projectStatusOverview,
      },
    };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

/**
 * Get all projects assigned to the Delivery Manager
 */
export async function getDMProjects(dmId: string) {
  try {
    const authorizedUser = await requireActionAccess("approvals");
    if (dmId !== authorizedUser.id) throw new Error("Forbidden");

    const projects = await prisma.project.findMany({
      where: {
        deliveryManagerId: dmId,
        isActive: true,
      },
      include: {
        client: true,
        allocations: {
          where: {
            isActive: true,
            allocationStatus: AllocationStatus.PROJECT,
          },
          include: {
            employee: true,
          },
        },
      },
      orderBy: {
        name: "asc",
      },
    });

    // For each project, compute summary stats
    const serialized = await Promise.all(
      projects.map(async (project) => {
        // Unique employee list size (excluding the DM themselves for approval queues)
        const uniqueEmps = Array.from(
          new Set(project.allocations.map((a) => a.employeeId).filter((id) => id !== dmId))
        );
        
        // Sum of allocations
        const totalAlloc = project.allocations.reduce((sum, a) => sum + Number(a.allocationPercentage || 0), 0);
        const avgAllocation = project.allocations.length > 0 ? Math.round(totalAlloc / project.allocations.length) : 0;

        // Pending timesheets that actually have entries for THIS specific project (excluding DM themselves)
        const pendingTimesheets = await prisma.timesheetHeader.count({
          where: {
            status: TimesheetStatus.SUBMITTED,
            isActive: true,
            employeeId: { in: uniqueEmps },
            days: {
              some: {
                isActive: true,
                entries: {
                  some: {
                    projectId: project.id,
                    approvalStatus: ApprovalStatus.PENDING,
                    isActive: true,
                  },
                },
              },
            },
          },
        });

        // Overdue timesheets (unsubmitted or missing past weekEnd) for allocated members of this project (excluding DM)
        const projOverdueRes = await getDMOverdueTimesheets(dmId, project.id);
        const overdueTimesheets = projOverdueRes.success && projOverdueRes.data ? projOverdueRes.data.length : 0;

        return {
          id: project.id,
          name: project.name,
          clientName: project.client.name,
          startDate: project.startDate,
          endDate: project.endDate,
          status: project.status,
          teamSize: uniqueEmps.length,
          avgAllocation,
          pendingTimesheets,
          overdueTimesheets,
        };
      })
    );

    return { success: true, data: serialized };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

/**
 * Get a specific project's details
 */
export async function getDMProjectDetails(projectId: string, dmId: string) {
  try {
    const authorizedUser = await requireActionAccess("approvals");
    if (dmId !== authorizedUser.id) throw new Error("Forbidden");

    const project = await prisma.project.findFirst({
      where: {
        id: projectId,
        deliveryManagerId: dmId,
        isActive: true,
      },
      include: {
        client: true,
        deliveryManager: true,
        projectActivities: {
          where: { isActive: true },
        },
      },
    });

    if (!project) {
      return { success: false, error: "Project not found or access denied." };
    }

    return { success: true, data: project };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

/**
 * Get a project's team members
 */
export async function getDMProjectTeam(projectId: string) {
  try {
    await requireActionAccess("approvals");

    const allocations = await prisma.employeeAllocation.findMany({
      where: {
        projectId,
        isActive: true,
        allocationStatus: AllocationStatus.PROJECT,
      },
      include: {
        employee: {
          include: {
            designation: true,
            department: true,
          },
        },
      },
      orderBy: {
        employee: {
          firstName: "asc",
        },
      },
    });

    const serialized = allocations.map(a => ({
      id: a.id,
      employeeId: a.employee.id,
      name: `${a.employee.firstName} ${a.employee.lastName}`,
      designation: a.employee.designation?.name || "Employee",
      department: a.employee.department?.name || "N/A",
      allocationPercentage: Number(a.allocationPercentage),
      startDate: a.startDate,
      endDate: a.endDate,
    }));

    return { success: true, data: serialized };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

/**
 * Get pending timesheets for approval
 */
export async function getPendingApprovals(dmId: string, projectIdFilter?: string, employeeIdFilter?: string) {
  try {
    const authorizedUser = await requireActionAccess("approvals");
    if (dmId !== authorizedUser.id) throw new Error("Forbidden");

    // 1. Get all projects managed by this DM
    const projects = await prisma.project.findMany({
      where: {
        deliveryManagerId: dmId,
        isActive: true,
      },
      select: { id: true },
    });
    const dmProjectIds = projects.map(p => p.id);

    // Apply project filter if requested
    const targetProjectIds = projectIdFilter ? [projectIdFilter] : dmProjectIds;

    // 2. Fetch SUBMITTED timesheet headers containing entries for target project(s)
    // Exclude the DM's own timesheet (self-approval prohibited; routed to DM's reporting manager)
    const timesheets = await prisma.timesheetHeader.findMany({
      where: {
        status: TimesheetStatus.SUBMITTED,
        isActive: true,
        employeeId: {
          not: dmId,
          ...(employeeIdFilter ? { equals: employeeIdFilter } : {}),
        },
        days: {
          some: {
            isActive: true,
            entries: {
              some: {
                projectId: { in: targetProjectIds },
                approvalStatus: ApprovalStatus.PENDING,
                isActive: true,
              },
            },
          },
        },
      },
      include: {
        employee: {
          include: {
            designation: true,
          },
        },
        days: {
          where: { isActive: true },
          include: {
            entries: {
              where: { isActive: true },
              include: {
                project: true,
                projectActivity: true,
              },
            },
          },
        },
      },
      orderBy: {
        weekStart: "desc",
      },
    });

    // Format rows and aggregate hours for the matched project(s)
    const results = timesheets.map(t => {
      let totalHours = 0;
      const projectsList: string[] = [];

      t.days.forEach(d => {
        d.entries.forEach(e => {
          if (e.projectId && targetProjectIds.includes(e.projectId)) {
            if (!projectsList.includes(e.project?.name || "")) {
              projectsList.push(e.project?.name || "");
            }
            if (e.approvalStatus === ApprovalStatus.PENDING) {
              totalHours += Number(e.hours);
            }
          }
        });
      });

      return {
        id: t.id,
        employeeName: `${t.employee.firstName} ${t.employee.lastName}`,
        employeeId: t.employeeId,
        designation: t.employee.designation?.name || "Employee",
        weekStart: t.weekStart,
        weekEnd: t.weekEnd,
        totalHours,
        projects: projectsList.join(", "),
        matchesProject: true,
        tHeader: t,
      };
    });

    // Deeply serialize Decimals to raw Javascript numbers
    const serializedData = results.map(r => ({
      ...r,
      weekStart: r.weekStart.toISOString(),
      weekEnd: r.weekEnd.toISOString(),
      tHeader: {
        ...r.tHeader,
        weekStart: r.tHeader.weekStart.toISOString(),
        weekEnd: r.tHeader.weekEnd.toISOString(),
        expectedHours: Number(r.tHeader.expectedHours),
        submittedHours: Number(r.tHeader.submittedHours),
        createdAt: r.tHeader.createdAt.toISOString(),
        updatedAt: r.tHeader.updatedAt.toISOString(),
        submittedAt: r.tHeader.submittedAt ? r.tHeader.submittedAt.toISOString() : null,
        days: r.tHeader.days.map(d => ({
          ...d,
          workDate: d.workDate.toISOString(),
          expectedHours: Number(d.expectedHours),
          loggedHours: Number(d.loggedHours),
          createdAt: d.createdAt.toISOString(),
          updatedAt: d.updatedAt.toISOString(),
          entries: d.entries.map(e => ({
            ...e,
            hours: Number(e.hours),
            createdAt: e.createdAt.toISOString(),
            updatedAt: e.updatedAt.toISOString()
          }))
        }))
      }
    }));

    return { success: true, data: serializedData };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

/**
 * Get overdue (unsubmitted / missing) timesheets for employees on DM's projects
 */
export async function getDMOverdueTimesheets(dmId: string, projectIdFilter?: string, employeeIdFilter?: string) {
  try {
    const authorizedUser = await requireActionAccess("approvals");
    if (dmId !== authorizedUser.id) throw new Error("Forbidden");

    // 1. Get projects managed by DM
    const projects = await prisma.project.findMany({
      where: {
        deliveryManagerId: dmId,
        isActive: true,
        ...(projectIdFilter ? { id: projectIdFilter } : {}),
      },
      select: {
        id: true,
        name: true,
        projectCode: true,
      },
    });
    const dmProjectIds = projects.map(p => p.id);
    const projectMap = new Map(projects.map(p => [p.id, p]));

    // 2. Fetch active allocations for these projects
    const allocations = await prisma.employeeAllocation.findMany({
      where: {
        projectId: { in: dmProjectIds },
        isActive: true,
        allocationStatus: AllocationStatus.PROJECT,
        ...(employeeIdFilter ? { employeeId: employeeIdFilter } : {}),
      },
      include: {
        employee: {
          include: {
            designation: true,
            department: true,
          },
        },
      },
    });

    // Exclude the DM from their own overdue queue (self-reminders and self-tracking not applicable)
    const uniqueEmployeeIds = Array.from(
      new Set(allocations.map((a) => a.employeeId).filter((id) => id !== dmId))
    );
    const employeeAllocationsMap = new Map<
      string,
      { projects: string[]; allocationPercentage: number; employee: any }
    >();

    allocations.forEach((a) => {
      const existing = employeeAllocationsMap.get(a.employeeId);
      const projName = projectMap.get(a.projectId || "")?.name || "Project";
      if (!existing) {
        employeeAllocationsMap.set(a.employeeId, {
          projects: [projName],
          allocationPercentage: Number(a.allocationPercentage),
          employee: a.employee,
        });
      } else {
        if (!existing.projects.includes(projName)) {
          existing.projects.push(projName);
        }
        existing.allocationPercentage += Number(a.allocationPercentage);
      }
    });

    const now = new Date();
    const timesheetStartDate = await getTimesheetStartDate();

    // 3. Compute past 4 completed weekly period boundaries (Monday..Sunday)
    const pastCompletedWeeks: { weekStart: Date; weekEnd: Date }[] = [];
    const currentDay = now.getDay();
    const diffToCurrentMonday = currentDay === 0 ? -6 : 1 - currentDay;
    const currentWeekMonday = new Date(now);
    currentWeekMonday.setDate(now.getDate() + diffToCurrentMonday);
    currentWeekMonday.setHours(0, 0, 0, 0);

    for (let i = 1; i <= 4; i++) {
      const wStart = new Date(currentWeekMonday);
      wStart.setDate(currentWeekMonday.getDate() - i * 7);
      wStart.setHours(0, 0, 0, 0);

      const wEnd = new Date(wStart);
      wEnd.setDate(wStart.getDate() + 6);
      wEnd.setHours(23, 59, 59, 999);

      // Exclude completed weeks that ended before the application's go-live start date
      if (timesheetStartDate && wEnd < timesheetStartDate) {
        continue;
      }

      pastCompletedWeeks.push({ weekStart: wStart, weekEnd: wEnd });
    }

    if (pastCompletedWeeks.length === 0) {
      return { success: true, data: [] };
    }

    // 4. Fetch all existing timesheet headers for these team members across the target weeks
    const earliestWeekStart = pastCompletedWeeks[pastCompletedWeeks.length - 1]?.weekStart || new Date();
    const existingHeaders = await prisma.timesheetHeader.findMany({
      where: {
        employeeId: { in: uniqueEmployeeIds },
        weekStart: { gte: earliestWeekStart },
        isActive: true,
      },
      include: {
        employee: {
          include: {
            designation: true,
            department: true,
          },
        },
        days: {
          where: { isActive: true },
          include: {
            entries: {
              where: { isActive: true },
              include: {
                project: true,
              },
            },
          },
        },
      },
      orderBy: {
        weekEnd: "desc",
      },
    });

    // Map existing headers by `employeeId_weekStartTimestamp`
    const headerMap = new Map<string, (typeof existingHeaders)[0]>();
    existingHeaders.forEach((h) => {
      const key = `${h.employeeId}_${h.weekStart.getTime()}`;
      headerMap.set(key, h);
    });

    const overdueList: any[] = [];

    // 5. Build overdue items for both:
    // a) Existing headers in DRAFT or OVERDUE
    // b) Missing headers (uninitiated timesheets with 0 hrs)
    for (const empId of uniqueEmployeeIds) {
      const empData = employeeAllocationsMap.get(empId);
      if (!empData) continue;

      const employee = empData.employee;
      const employeeName = `${employee.firstName} ${employee.lastName}`;
      const joiningDate = new Date(employee.joiningDate || "2000-01-01");

      for (const week of pastCompletedWeeks) {
        // Skip weeks before employee joined or before timesheet start date
        if (week.weekEnd < joiningDate) continue;
        if (timesheetStartDate && week.weekEnd < timesheetStartDate) continue;

        const key = `${empId}_${week.weekStart.getTime()}`;
        const header = headerMap.get(key);

        if (header) {
          // If header exists, check if it is unsubmitted / overdue
          if (
            header.status === TimesheetStatus.DRAFT ||
            header.status === TimesheetStatus.OVERDUE
          ) {
            const totalLoggedHours = header.days.reduce(
              (sum, d) => sum + Number(d.loggedHours || 0),
              0
            );
            const msDiff = now.getTime() - new Date(header.weekEnd).getTime();
            const daysOverdue = Math.max(1, Math.floor(msDiff / (1000 * 60 * 60 * 24)));

            overdueList.push({
              id: header.id,
              employeeId: header.employeeId,
              employeeName,
              email: employee.email,
              designation: employee.designation?.name || "Employee",
              department: employee.department?.name || "Delivery",
              projects: empData.projects.join(", "),
              weekStart: header.weekStart.toISOString(),
              weekEnd: header.weekEnd.toISOString(),
              expectedHours: Number(header.expectedHours || 40),
              loggedHours: totalLoggedHours,
              daysOverdue,
              status: "OVERDUE",
            });
          }
        } else {
          // No header exists at all -> Missing timesheet submission
          const msDiff = now.getTime() - week.weekEnd.getTime();
          const daysOverdue = Math.max(1, Math.floor(msDiff / (1000 * 60 * 60 * 24)));

          overdueList.push({
            id: `missing_${empId}_${week.weekStart.getTime()}`,
            employeeId: empId,
            employeeName,
            email: employee.email,
            designation: employee.designation?.name || "Employee",
            department: employee.department?.name || "Delivery",
            projects: empData.projects.join(", "),
            weekStart: week.weekStart.toISOString(),
            weekEnd: week.weekEnd.toISOString(),
            expectedHours: 40,
            loggedHours: 0,
            daysOverdue,
            status: "MISSING",
          });
        }
      }
    }

    // Sort by most days overdue descending
    overdueList.sort((a, b) => new Date(b.weekEnd).getTime() - new Date(a.weekEnd).getTime());

    return { success: true, data: overdueList };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

/**
 * Send an overdue timesheet reminder notification to an employee
 */
export async function sendDMOverdueReminder(data: {
  employeeId: string;
  timesheetId: string;
  weekEndingDate: string;
  dmId: string;
}) {
  try {
    const authorizedUser = await requireActionAccess("approvals");
    if (data.dmId !== authorizedUser.id) throw new Error("Forbidden");

    const dm = await prisma.user.findUnique({
      where: { id: data.dmId },
      select: { firstName: true, lastName: true },
    });
    const dmName = dm ? `${dm.firstName} ${dm.lastName}` : "Your Delivery Manager";

    await prisma.notification.create({
      data: {
        userId: data.employeeId,
        type: NotificationType.IN_APP,
        title: "Overdue Timesheet Reminder",
        message: `${dmName} has requested you submit your overdue timesheet for the week ending ${new Date(data.weekEndingDate).toLocaleDateString()}. Please complete and submit your logged hours.`,
        status: NotificationStatus.SENT,
      },
    });

    revalidatePath("/dashboard/approval-workspace/approvals");
    revalidatePath("/dashboard/approval-workspace/projects");
    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

/**
 * Approve or Reject a Timesheet Header or Specific Entry
 */
export async function submitTimesheetApproval(
  timesheetId: string,
  approverId: string,
  action: "APPROVE" | "REJECT" | "RETURN",
  comments?: string,
  entryId?: string // Optional specific entry ID
) {
  try {
    const authorizedUser = await requireActionAccess("approvals");
    if (approverId !== authorizedUser.id) throw new Error("Forbidden");

    const statusVal = action === "APPROVE" ? ApprovalStatus.APPROVED : ApprovalStatus.REJECTED;
    const headerStatusVal =
      action === "APPROVE"
        ? TimesheetStatus.APPROVED
        : action === "REJECT"
        ? TimesheetStatus.REJECTED
        : TimesheetStatus.RETURNED;

    await prisma.$transaction(async (tx) => {
      if (entryId) {
        // 1. Update specific entry status
        await tx.timesheetEntry.update({
          where: { id: entryId },
          data: { approvalStatus: statusVal },
        });

        // 2. Create TimesheetApproval record for the entry
        await tx.timesheetApproval.create({
          data: {
            timesheetEntryId: entryId,
            approverId,
            status: statusVal,
            comments,
            approvedAt: new Date(),
          },
        });

        // 3. Optional: update header status if all entries are approved or rejected
        const entry = await tx.timesheetEntry.findUnique({
          where: { id: entryId },
          include: {
            day: {
              include: {
                timesheet: {
                  include: {
                    days: {
                      include: {
                        entries: true,
                      },
                    },
                  },
                },
              },
            },
          },
        });

        if (entry) {
          const header = entry.day.timesheet;
          const allEntries: any[] = [];
          header.days.forEach(d => allEntries.push(...d.entries));

          const allApproved = allEntries.every(e => e.approvalStatus === ApprovalStatus.APPROVED);
          const anyRejected = allEntries.some(e => e.approvalStatus === ApprovalStatus.REJECTED);

          let nextHeaderStatus: TimesheetStatus = TimesheetStatus.PARTIALLY_APPROVED;
          if (allApproved) {
            nextHeaderStatus = TimesheetStatus.APPROVED;
          } else if (anyRejected) {
            nextHeaderStatus = TimesheetStatus.REJECTED;
          }

          await tx.timesheetHeader.update({
            where: { id: header.id },
            data: { status: nextHeaderStatus },
          });
        }
      } else {
        // Approve / Reject / Return entire Timesheet Header
        await tx.timesheetHeader.update({
          where: { id: timesheetId },
          data: {
            status: headerStatusVal,
          },
        });

        // Update all individual entries to match
        const days = await tx.timesheetDay.findMany({
          where: { timesheetId, isActive: true },
          select: { id: true },
        });
        const dayIds = days.map(d => d.id);

        await tx.timesheetEntry.updateMany({
          where: { dayId: { in: dayIds }, isActive: true },
          data: { approvalStatus: statusVal },
        });

        // Record header approval log
        await tx.timesheetApproval.create({
          data: {
            timesheetHeaderId: timesheetId,
            approverId,
            status: statusVal,
            comments,
            approvedAt: new Date(),
          },
        });
      }
    });

    revalidatePath("/dashboard/approval-workspace/approvals");
    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

/**
 * Create a new Resource Request (to TMG)
 */
export async function createDMResourceRequest(data: {
  projectId: string;
  designationId: string;
  quantity: number;
  experienceYears: number;
  requestedById: string;
  priority: "HIGH" | "MEDIUM" | "LOW";
}) {
  try {
    const authorizedUser = await requireActionAccess("approvals");
    if (data.requestedById !== authorizedUser.id) throw new Error("Forbidden");

    const validated = ResourceRequestSchema.parse(data);

    const request = await prisma.resourceRequest.create({
      data: {
        projectId: validated.projectId,
        designationId: validated.designationId,
        quantity: validated.quantity,
        experienceYears: validated.experienceYears,
        requestedById: validated.requestedById,
        priority: validated.priority,
        status: ApprovalStatus.PENDING,
      },
    });

    revalidatePath("/dashboard/approval-workspace/resource-requests");
    return { success: true, data: request };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

/**
 * Release an Employee back to TMG/bench
 */
export async function releaseEmployeeFromDM(data: {
  employeeId: string;
  projectId: string;
  releaseDate: string;
  reason: string;
}) {
  try {
    await requireActionAccess("approvals");

    const validated = ReleaseResourceSchema.parse(data);

    // Find active allocation
    const allocation = await prisma.employeeAllocation.findFirst({
      where: {
        employeeId: validated.employeeId,
        projectId: validated.projectId,
        isActive: true,
      },
    });

    if (!allocation) {
      return { success: false, error: "Active allocation not found for this employee on this project." };
    }

    // Deactivate project allocation and move to bench
    await prisma.$transaction(async (tx) => {
      await tx.employeeAllocation.update({
        where: { id: allocation.id },
        data: {
          isActive: false,
          allocationStatus: AllocationStatus.RELEASED,
          endDate: new Date(validated.releaseDate),
        },
      });

      // Also deactivate ProjectMember
      const projectMember = await tx.projectMember.findUnique({
        where: {
          projectId_userId: {
            projectId: validated.projectId,
            userId: validated.employeeId,
          },
        },
      });

      if (projectMember) {
        await tx.projectMember.update({
          where: { id: projectMember.id },
          data: {
            isActive: false,
            endDate: new Date(validated.releaseDate),
          },
        });
      }

      // Check if employee has any other active project allocations
      const activeProjectAllocations = await tx.employeeAllocation.findMany({
        where: {
          employeeId: validated.employeeId,
          isActive: true,
          allocationStatus: AllocationStatus.PROJECT,
          id: { not: allocation.id },
        },
      });

      if (activeProjectAllocations.length === 0) {
        // Find TMG lead or default
        const defaultTMG = await tx.user.findFirst({
          where: {
            userRoles: {
              some: {
                role: {
                  name: "TMG",
                },
              },
            },
          },
        });

        // Create new 100% Bench allocation
        await tx.employeeAllocation.create({
          data: {
            employeeId: validated.employeeId,
            projectId: null,
            reportingManagerId: defaultTMG?.id || validated.employeeId,
            allocationPercentage: 100,
            allocationStatus: AllocationStatus.BENCH,
            startDate: new Date(validated.releaseDate),
            isActive: true,
          },
        });

        // Update employee bench status details
        await tx.user.update({
          where: { id: validated.employeeId },
          data: {
            benchStatus: "AVAILABLE",
            benchStartDate: new Date(validated.releaseDate),
          },
        });
      }
    });

    revalidatePath("/dashboard/approval-workspace/projects");
    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

/**
 * Get report data for DM
 */
export async function getDMReportsData(dmId: string) {
  try {
    const authorizedUser = await requireActionAccess("approvals");
    if (dmId !== authorizedUser.id) throw new Error("Forbidden");

    return { success: true, data: await loadDeliveryReport(dmId) };
  } catch (error: unknown) {
    console.error("getDMReportsData error:", error);
    return { success: false, error: "Unable to load delivery reports. Please try again." };
  }
}

export async function createProjectActivity(data: { projectId: string; taskId: string }) {
  try {
    const user = await requireActionAccess("approvals");
    const activity = await assignDeliveryProjectTask(data, user.id);
    revalidatePath("/dashboard", "layout");
    return { success: true, data: activity };
  } catch (error: unknown) {
    return { success: false, error: error instanceof Error ? error.message : "Unable to assign task." };
  }
}
