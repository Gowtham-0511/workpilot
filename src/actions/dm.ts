"use server";

import { countOverdueRowsForMembers } from "../lib/timesheets/overdueCounts";
import { loadPendingTimesheets, actOnTimesheet, requireTimesheetApprovalAccess } from "../lib/timesheets/approvalService";
import { activeProjectLeadershipScope } from "../lib/projects/repository";
import { requireActionAccess } from "../lib/auth/actionAuthorization";

import { revalidatePath } from "next/cache";
import { prisma } from "../lib/prisma";
import {
  AllocationStatus,
  ApprovalStatus,
  TimesheetStatus,
  ProjectStatus,
  NotificationType,
  NotificationStatus,
} from "../generated/prisma";
import { z } from "zod";
import { getTimesheetStartDate } from "@/lib/settings";
import { assignDeliveryProjectTask } from "../lib/tasks/service";
import { loadDeliveryReport } from "../lib/reports/service";
import { getApprovalErrorStatus, resolveNextApproverId } from "../lib/approvals/routing";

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
    const authorizedUser = await requireTimesheetApprovalAccess();
    if (dmId !== authorizedUser.id) throw new Error("Forbidden");

    // 1. Get assigned projects
    const projects = await prisma.project.findMany({
      where: {
        ...activeProjectLeadershipScope(dmId),
      },
    });

    const totalProjects = projects.length;
    const activeProjects = projects.filter(p => p.status === ProjectStatus.ACTIVE).length;

    const projectIds = projects.map(p => p.id);

    // 2. Team Size and utilization share one allocation query
    // (unique active team members excluding the DM themselves).
    const activeAllocations = await prisma.employeeAllocation.findMany({
      where: {
        projectId: { in: projectIds },
        isActive: true,
        allocationStatus: AllocationStatus.PROJECT,
      },
      select: {
        employeeId: true,
        allocationPercentage: true,
      },
    });
    // Exclude the DM themselves from their own approval/reminder queue to avoid self-approval
    const uniqueEmployeeIds = Array.from(
      new Set(activeAllocations.map((a) => a.employeeId).filter((id) => id !== dmId))
    );
    const teamSize = uniqueEmployeeIds.length;

    // 3-5. Independent counts, run together.
    const thirtyDaysFromNow = new Date();
    thirtyDaysFromNow.setDate(thirtyDaysFromNow.getDate() + 30);
    const [pendingTimesheetsCount, overdueRes, pendingRequestsCount, employeesReleasingCount] = await Promise.all([
      // Distinct submitted timesheet headers from allocated team members (excluding DM themselves)
      prisma.timesheetHeader.count({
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
      }),
      // Overdue timesheets from the common resolution logic
      getDMOverdueTimesheets(dmId),
      // Pending resource requests
      prisma.resourceRequest.count({
        where: {
          projectId: { in: projectIds },
          status: ApprovalStatus.PENDING,
          isActive: true,
        },
      }),
      // Employees releasing: active allocations ending in the next 30 days
      prisma.employeeAllocation.count({
        where: {
          projectId: { in: projectIds },
          isActive: true,
          allocationStatus: AllocationStatus.PROJECT,
          endDate: {
            gte: new Date(),
            lte: thirtyDaysFromNow,
          },
        },
      }),
    ]);
    const overdueTimesheetsCount = overdueRes.success && overdueRes.data ? overdueRes.data.length : 0;

    // 6. Utilization %: average allocation of all members across the DM's projects
    const totalAllocPercent = activeAllocations.reduce((sum, item) => sum + Number(item.allocationPercentage || 0), 0);
    const avgUtilization = activeAllocations.length > 0 ? Math.round(totalAllocPercent / activeAllocations.length) : 0;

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
 * Get all projects led by the Project Manager or Delivery Manager
 */
export async function getDMProjects(dmId: string) {
  try {
    const authorizedUser = await requireTimesheetApprovalAccess();
    if (dmId !== authorizedUser.id) throw new Error("Forbidden");

    // The overdue list is computed once for all of the DM's projects and counted
    // per project below, instead of re-running the whole calculation per project.
    const [projects, overdueRes] = await Promise.all([prisma.project.findMany({
      where: {
        ...activeProjectLeadershipScope(dmId),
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
    }), getDMOverdueTimesheets(dmId)]);
    const overdueEmployeeIds: string[] = overdueRes.success && overdueRes.data
      ? overdueRes.data.map((row: { employeeId: string }) => row.employeeId)
      : [];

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

        // Overdue timesheets (unsubmitted or missing past weekEnd) for allocated members of this project (excluding DM).
        // Overdue rows are per employee-week, so this project's count is the rows of its members.
        const overdueTimesheets = countOverdueRowsForMembers(overdueEmployeeIds, uniqueEmps);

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
    const authorizedUser = await requireTimesheetApprovalAccess();
    if (dmId !== authorizedUser.id) throw new Error("Forbidden");

    const project = await prisma.project.findFirst({
      where: {
        id: projectId,
        ...activeProjectLeadershipScope(dmId),
      },
      include: {
        billingModel: { select: { name: true } },
        client: true,
        deliveryManager: true,
        projectActivities: {
          where: { isActive: true, isProjectWide: true },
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
    const user = await requireTimesheetApprovalAccess();
    const project = await prisma.project.findFirst({
      where: { id: projectId, ...activeProjectLeadershipScope(user.id) },
      select: { id: true },
    });
    if (!project) throw new Error("Project not found or access denied.");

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
    const authorizedUser = await requireTimesheetApprovalAccess();
    if (dmId !== authorizedUser.id) throw new Error("Forbidden");
    const timesheets = await loadPendingTimesheets(dmId, projectIdFilter, employeeIdFilter);
    const targetProjectIds = [...new Set(timesheets.flatMap(header => header.days.flatMap(day => day.entries.map(entry => entry.projectId))))];

    // Format rows and aggregate hours for the matched project(s)
    const results = timesheets.map(t => {
      let totalHours = 0;
      const projectsList: string[] = [];

      t.days.forEach(d => {
        d.entries.forEach(e => {
          if (targetProjectIds.includes(e.projectId)) {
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
    const authorizedUser = await requireTimesheetApprovalAccess();
    if (dmId !== authorizedUser.id) throw new Error("Forbidden");

    // 1. Get projects managed by DM
    const projects = await prisma.project.findMany({
      where: {
        ...activeProjectLeadershipScope(dmId),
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

    // 2. Fetch active allocations for these projects (and the go-live date, independently)
    const [allocations, timesheetStartDate] = await Promise.all([
      prisma.employeeAllocation.findMany({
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
      }),
      getTimesheetStartDate(),
    ]);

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
    // Only the fields used below: the employee comes from the allocation, and
    // entries are never read, so they are not loaded.
    const existingHeaders = await prisma.timesheetHeader.findMany({
      where: {
        employeeId: { in: uniqueEmployeeIds },
        weekStart: { gte: earliestWeekStart },
        isActive: true,
      },
      select: {
        id: true,
        employeeId: true,
        weekStart: true,
        weekEnd: true,
        status: true,
        expectedHours: true,
        days: {
          where: { isActive: true },
          select: { loggedHours: true },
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
export async function submitTimesheetApproval(timesheetId: string, approverId: string, action: "APPROVE" | "REJECT" | "RETURN", comments?: string, entryId?: string): Promise<{ success: boolean; error?: string; statusCode?: number }> {
  try {
    const user = await requireTimesheetApprovalAccess();
    if (user.id !== approverId) {
      return { success: false, error: "Forbidden", statusCode: 403 };
    }
    await actOnTimesheet(timesheetId, user.id, action, comments, entryId);
    revalidatePath("/dashboard/approval-workspace/approvals");
    revalidatePath("/dashboard/approvals");
    revalidatePath("/dashboard/employee/timesheets");
    return { success: true };
  } catch (error: unknown) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to process timesheet.",
      statusCode: getApprovalErrorStatus(error, 400),
    };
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
        const reportingManagerId =
          (await resolveNextApproverId(tx, validated.employeeId)) ?? validated.employeeId;

        // Create new 100% Bench allocation
        await tx.employeeAllocation.create({
          data: {
            employeeId: validated.employeeId,
            projectId: null,
            reportingManagerId,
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
