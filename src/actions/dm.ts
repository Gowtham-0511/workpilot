"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "../lib/prisma";
import { AllocationStatus, ApprovalStatus, TimesheetStatus, ProjectStatus, BillingModel } from "../generated/prisma";
import { z } from "zod";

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

    // 2. Team Size (Unique active employees allocated to these projects)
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
    const uniqueEmployeeIds = Array.from(new Set(activeAllocations.map(a => a.employeeId)));
    const teamSize = uniqueEmployeeIds.length;

    // 3. Pending Timesheets count
    // Find timesheet headers in SUBMITTED state for employees who are currently allocated to these projects
    const pendingTimesheetsCount = await prisma.timesheetHeader.count({
      where: {
        status: TimesheetStatus.SUBMITTED,
        isActive: true,
        employeeId: { in: uniqueEmployeeIds },
      },
    });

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
        // Unique employee list size
        const uniqueEmps = Array.from(new Set(project.allocations.map(a => a.employeeId)));
        
        // Sum of allocations
        const totalAlloc = project.allocations.reduce((sum, a) => sum + Number(a.allocationPercentage || 0), 0);
        const avgAllocation = project.allocations.length > 0 ? Math.round(totalAlloc / project.allocations.length) : 0;

        // Pending timesheets for employees of this project
        const pendingTimesheets = await prisma.timesheetHeader.count({
          where: {
            status: TimesheetStatus.SUBMITTED,
            isActive: true,
            employeeId: { in: uniqueEmps },
          },
        });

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
    // 1. Get all projects managed by this DM
    const projects = await prisma.project.findMany({
      where: {
        deliveryManagerId: dmId,
        isActive: true,
      },
      select: { id: true },
    });
    const dmProjectIds = projects.map(p => p.id);

    // 2. Fetch employees who have active allocations on these projects
    const teamAllocations = await prisma.employeeAllocation.findMany({
      where: {
        projectId: { in: dmProjectIds },
        isActive: true,
      },
      select: { employeeId: true },
    });
    const dmEmployeeIds = Array.from(new Set(teamAllocations.map(a => a.employeeId)));

    // Apply optional employee filter
    const employeeIdsQuery = employeeIdFilter ? [employeeIdFilter] : dmEmployeeIds;

    // 3. Fetch SUBMITTED timesheet headers
    const timesheets = await prisma.timesheetHeader.findMany({
      where: {
        status: TimesheetStatus.SUBMITTED,
        isActive: true,
        employeeId: { in: employeeIdsQuery },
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

    // Filter by project inside the timesheet entries if projectIdFilter is provided
    let results = timesheets.map(t => {
      let totalHours = 0;
      let matchesProject = false;
      const projectsList: string[] = [];

      t.days.forEach(d => {
        d.entries.forEach(e => {
          if (e.projectId) {
            if (!projectsList.includes(e.project?.name || "")) {
              projectsList.push(e.project?.name || "");
            }
            if (!projectIdFilter || e.projectId === projectIdFilter) {
              matchesProject = true;
              totalHours += Number(e.hours);
            }
          }
        });
      });

      // If no filter is applied, totalHours is simply submittedHours
      if (!projectIdFilter) {
        totalHours = Number(t.submittedHours);
        matchesProject = true; // matches everything
      }

      return {
        id: t.id,
        employeeName: `${t.employee.firstName} ${t.employee.lastName}`,
        employeeId: t.employeeId,
        designation: t.employee.designation?.name || "Employee",
        weekStart: t.weekStart,
        weekEnd: t.weekEnd,
        totalHours,
        projects: projectsList.join(", "),
        matchesProject,
        tHeader: t,
      };
    });

    // Keep only rows that matched the project filter
    results = results.filter(r => r.matchesProject);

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
    const projects = await prisma.project.findMany({
      where: { deliveryManagerId: dmId, isActive: true },
      select: { id: true, name: true },
    });
    const projectIds = projects.map(p => p.id);

    // 1. Fetch team allocations
    const teamAllocations = await prisma.employeeAllocation.findMany({
      where: {
        projectId: { in: projectIds },
        isActive: true,
      },
      include: {
        employee: {
          include: {
            designation: true,
          },
        },
        project: true,
      },
    });

    const allocationsReport = teamAllocations.map(a => ({
      employeeName: `${a.employee.firstName} ${a.employee.lastName}`,
      project: a.project?.name || "Bench",
      role: a.employee.designation?.name || "Employee",
      allocationPercentage: Number(a.allocationPercentage),
      startDate: a.startDate,
      endDate: a.endDate,
    }));

    // 2. Fetch logged hours split (Billable vs Non-Billable)
    const entries = await prisma.timesheetEntry.findMany({
      where: {
        projectId: { in: projectIds },
        isActive: true,
      },
      include: {
        projectActivity: true,
        day: {
          include: {
            timesheet: {
              include: {
                employee: true,
              },
            },
          },
        },
        project: true,
      },
    });

    let billableHours = 0;
    let nonBillableHours = 0;
    const weeklyTimesheetSummary: any[] = [];

    entries.forEach(e => {
      const hours = Number(e.hours);
      const isBillable = e.projectActivity?.billingType === "BILLABLE";
      if (isBillable) {
        billableHours += hours;
      } else {
        nonBillableHours += hours;
      }

      weeklyTimesheetSummary.push({
        employeeName: `${e.day.timesheet.employee.firstName} ${e.day.timesheet.employee.lastName}`,
        project: e.project?.name || "Unknown",
        activity: e.projectActivity?.name || "Bench Activity",
        hours,
        date: e.day.workDate,
        billingType: e.projectActivity?.billingType || "NON_BILLABLE",
        status: e.approvalStatus,
      });
    });

    return {
      success: true,
      data: {
        allocationsReport,
        weeklyTimesheetSummary,
        billableHours,
        nonBillableHours,
      },
    };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function createProjectActivity(data: {
  projectId: string;
  name: string;
  billingType: "BILLABLE" | "NON_BILLABLE";
  description?: string;
}) {
  try {
    const activity = await prisma.projectActivity.create({
      data: {
        projectId: data.projectId,
        name: data.name,
        billingType: data.billingType,
        description: data.description || null,
      },
    });

    revalidatePath(`/dashboard/approval-workspace/projects/${data.projectId}`);
    return { success: true, data: activity };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}
