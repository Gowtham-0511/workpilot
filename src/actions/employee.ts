"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "../lib/prisma";
import {
  AllocationStatus,
  ApprovalStatus,
  TimesheetStatus,
  LeaveStatus,
  ExpenseStatus,
  NotificationStatus,
  WorkLocation,
  Shift,
  EntryCategory,
} from "../generated/prisma";
import { z } from "zod";
import { getCurrentUser } from "../lib/auth";
import { resolveReportingManagerId } from "../lib/reportingManager";
import { isAzureOpenAIConfigured } from "../lib/ai/azureOpenAI";
import {
  generateEntryDescriptions,
  type DescriptionSlot,
} from "../lib/ai/timesheetSuggestions";
import {
  distributeDailyHours,
  pickDefaultActivity,
  type ActivityChoice,
} from "../lib/ai/timesheetPlanning";

// ─────────────────────────────────────────────────────────────────────────────
// Editable timesheet statuses
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Statuses in which an employee may still edit and (re)submit a weekly
 * timesheet. REJECTED is included so an employee can correct a rejected week
 * and resubmit it — editing recreates the affected days' entries as PENDING and
 * submit creates fresh PENDING approvals, so the week is re-reviewed cleanly.
 */
const EDITABLE_TIMESHEET_STATUSES: readonly TimesheetStatus[] = [
  TimesheetStatus.DRAFT,
  TimesheetStatus.RETURNED,
  TimesheetStatus.OVERDUE,
  TimesheetStatus.REJECTED,
];

function isEditableTimesheetStatus(status: TimesheetStatus): boolean {
  return EDITABLE_TIMESHEET_STATUSES.includes(status);
}

// ─────────────────────────────────────────────────────────────────────────────
// Zod Schemas
// ─────────────────────────────────────────────────────────────────────────────

const TimesheetEntrySchema = z.object({
  dayId: z.string().min(1, "Day is required"),
  projectId: z.string().min(1, "Project is required"),
  projectActivityId: z.string().min(1, "Activity is required"),
  billingType: z.enum(["BILLABLE", "NON_BILLABLE"]),
  hours: z.number().min(0).max(24),
  description: z.string().min(1, "Description is required"),
  workLocationId: z.string().min(1, "Location is required"),
  shiftId: z.string().min(1, "Shift is required"),
  categoryId: z.string().min(1, "Category is required"),
  workItemId: z.string().nullable().optional(),
});

const SaveTimesheetDraftSchema = z.object({
  timesheetHeaderId: z.string().min(1, "Timesheet header ID is required"),
  entries: z.array(TimesheetEntrySchema),
});

const LeaveRequestSchema = z.object({
  employeeId: z.string().min(1, "Employee is required"),
  leaveTypeId: z.string().min(1, "Leave type is required"),
  fromDate: z.string().min(1, "From date is required"),
  toDate: z.string().min(1, "To date is required"),
  totalDays: z.number().min(0.5, "Must be at least half a day"),
  reason: z.string().optional(),
});

const ExpenseSchema = z.object({
  employeeId: z.string().min(1, "Employee is required"),
  projectId: z.string().nullable().optional(),
  expenseDate: z.string().min(1, "Date is required"),
  expenseType: z.string().min(1, "Type is required"),
  amount: z.number().min(0.01, "Amount must be greater than 0"),
  currencyId: z.string().min(1, "Currency is required"),
  description: z.string().optional(),
});

const UpdateProfileSchema = z.object({
  phone: z.string().optional(),
  skills: z.string().optional(),
});

const SuggestTimesheetSchema = z.object({
  timesheetHeaderId: z.string().min(1, "Timesheet header ID is required"),
});

// ─────────────────────────────────────────────────────────────────────────────
// Dashboard
// ─────────────────────────────────────────────────────────────────────────────

export async function getEmployeeDashboard(employeeId: string) {
  try {
    // Get employee with country for policy
    const employee = await prisma.user.findUnique({
      where: { id: employeeId },
      include: {
        country: {
          include: { policies: true, holidays: true },
        },
      },
    });

    if (!employee) {
      return { success: false, error: "Employee not found" };
    }

    const policy = employee.country.policies.find((p) => p.isActive);
    const weeklyHours = policy ? Number(policy.weeklyHours) : 40;
    const workingHoursPerDay = policy ? Number(policy.workingHoursPerDay) : 8;

    // Current week boundaries (Monday-based)
    const now = new Date();
    const dayOfWeek = now.getDay();
    const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    const weekStart = new Date(now);
    weekStart.setDate(now.getDate() + diffToMonday);
    weekStart.setHours(0, 0, 0, 0);

    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekStart.getDate() + 6);
    weekEnd.setHours(23, 59, 59, 999);

    // Current week timesheet
    const currentTimesheet = await prisma.timesheetHeader.findFirst({
      where: {
        employeeId,
        weekStart: { gte: weekStart },
        weekEnd: { lte: weekEnd },
        isActive: true,
      },
    });

    const loggedHours = currentTimesheet
      ? Number(currentTimesheet.submittedHours)
      : 0;

    // Active allocations
    const allocations = await prisma.employeeAllocation.findMany({
      where: {
        employeeId,
        isActive: true,
      },
      include: {
        project: {
          include: {
            client: true,
          },
        },
      },
    });

    const projectAllocations = allocations
      .filter((a) => a.allocationStatus === AllocationStatus.PROJECT && a.project)
      .map((a) => ({
        id: a.id,
        projectId: a.project!.id,
        projectName: a.project!.name,
        projectCode: a.project!.projectCode,
        clientName: a.project!.client.name,
        allocationPercentage: Number(a.allocationPercentage),
      }));

    const isBench = allocations.some(
      (a) => a.allocationStatus === AllocationStatus.BENCH
    );

    // Pending actions
    const pendingTimesheets = await prisma.timesheetHeader.count({
      where: {
        employeeId,
        status: TimesheetStatus.DRAFT,
        isActive: true,
      },
    });

    const pendingLeaves = await prisma.leaveRequest.count({
      where: {
        employeeId,
        status: LeaveStatus.PENDING,
        isActive: true,
      },
    });

    const pendingExpenses = await prisma.expense.count({
      where: {
        employeeId,
        status: ExpenseStatus.PENDING,
        isActive: true,
      },
    });

    // Upcoming holidays (next 30 days)
    const thirtyDaysLater = new Date();
    thirtyDaysLater.setDate(thirtyDaysLater.getDate() + 30);

    const upcomingHolidays = await prisma.holidayCalendar.findMany({
      where: {
        countryId: employee.countryId,
        isActive: true,
        holidayDate: {
          gte: now,
          lte: thirtyDaysLater,
        },
      },
      orderBy: { holidayDate: "asc" },
      take: 5,
    });

    // Unread notifications count
    const unreadNotifications = await prisma.notification.count({
      where: {
        userId: employeeId,
        status: { in: [NotificationStatus.PENDING, NotificationStatus.SENT] },
        isActive: true,
      },
    });

    return {
      success: true,
      data: {
        employeeName: employee.firstName,
        weeklyHours,
        workingHoursPerDay,
        loggedHours,
        remainingHours: weeklyHours - loggedHours,
        timesheetStatus: currentTimesheet?.status || null,
        projectAllocations,
        isBench,
        pendingTimesheets,
        pendingLeaves,
        pendingExpenses,
        unreadNotifications,
        upcomingHolidays: upcomingHolidays.map((h) => ({
          id: h.id,
          name: h.holidayName,
          date: h.holidayDate.toISOString(),
        })),
      },
    };
  } catch (error) {
    console.error("getEmployeeDashboard error:", error);
    return { success: false, error: "Failed to load dashboard data" };
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// My Projects
// ─────────────────────────────────────────────────────────────────────────────

export async function getEmployeeProjects(employeeId: string) {
  try {
    const memberships = await prisma.projectMember.findMany({
      where: {
        userId: employeeId,
        isActive: true,
      },
      include: {
        project: {
          include: {
            client: true,
            deliveryManager: true,
          },
        },
        projectRole: true,
      },
    });

    const dmProjects = await prisma.project.findMany({
      where: {
        deliveryManagerId: employeeId,
        isActive: true,
      },
      include: {
        client: true,
        deliveryManager: true,
      },
    });

    const allocations = await prisma.employeeAllocation.findMany({
      where: {
        employeeId,
        isActive: true,
        allocationStatus: AllocationStatus.PROJECT,
      },
    });

    const allocationMap = new Map(
      allocations
        .filter((a) => a.projectId)
        .map((a) => [a.projectId!, Number(a.allocationPercentage)])
    );

    // The "Reporting Manager" on a project card is who approves the employee's
    // timesheet for that project: normally the project's delivery manager, but
    // for projects the employee delivers themselves it must be their own org
    // line manager — an employee never reports to themselves.
    const needsOwnManager =
      dmProjects.length > 0 ||
      memberships.some((m) => m.project.deliveryManagerId === employeeId);
    let ownLineManagerName: string | null = null;
    if (needsOwnManager) {
      const resolvedId = await resolveReportingManagerId(prisma, employeeId);
      if (resolvedId !== employeeId) {
        const mgr = await prisma.user.findUnique({
          where: { id: resolvedId },
          select: { displayName: true },
        });
        ownLineManagerName = mgr?.displayName ?? null;
      }
    }

    const dmProjectsMapped = dmProjects
      .filter((p) => !memberships.some((m) => m.project.id === p.id))
      .map((p) => ({
        id: p.id,
        projectCode: p.projectCode,
        name: p.name,
        description: p.description,
        clientName: p.client.name,
        reportingManagerName:
          ownLineManagerName ??
          p.deliveryManager?.displayName ??
          "Unassigned",
        role: "Delivery Manager",
        allocationPercentage: allocationMap.get(p.id) || 0,
        status: p.status,
        startDate: p.startDate.toISOString(),
        endDate: p.endDate?.toISOString() || null,
      }));

    const projects = [
      ...memberships.map((m) => ({
        id: m.project.id,
        projectCode: m.project.projectCode,
        name: m.project.name,
        description: m.project.description,
        clientName: m.project.client.name,
        reportingManagerName:
          m.project.deliveryManagerId === employeeId && ownLineManagerName
            ? ownLineManagerName
            : m.project.deliveryManager?.displayName ?? "Unassigned",
        role: m.projectRole.name,
        allocationPercentage: allocationMap.get(m.project.id) || 0,
        status: m.project.status,
        startDate: m.project.startDate.toISOString(),
        endDate: m.project.endDate?.toISOString() || null,
      })),
      ...dmProjectsMapped,
    ];

    return { success: true, data: projects };
  } catch (error) {
    console.error("getEmployeeProjects error:", error);
    return { success: false, error: "Failed to load projects" };
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// My Allocations
// ─────────────────────────────────────────────────────────────────────────────

export async function getEmployeeAllocations(employeeId: string) {
  try {
    const allocations = await prisma.employeeAllocation.findMany({
      where: {
        employeeId,
        isActive: true,
      },
      include: {
        project: true,
        reportingManager: true,
      },
      orderBy: { allocationPercentage: "desc" },
    });

    // Legacy/self-managed allocations may store the employee as their own
    // reporting manager. Fall back to the employee's resolved org line manager
    // so the card matches the actual timesheet approver instead of showing the
    // employee reporting to themselves.
    const hasSelfReferential = allocations.some(
      (a) => a.reportingManagerId === employeeId
    );
    let fallbackManagerName: string | null = null;
    if (hasSelfReferential) {
      const resolvedId = await resolveReportingManagerId(prisma, employeeId);
      if (resolvedId !== employeeId) {
        const mgr = await prisma.user.findUnique({
          where: { id: resolvedId },
          select: { displayName: true },
        });
        fallbackManagerName = mgr?.displayName ?? null;
      }
    }

    const data = allocations.map((a) => ({
      id: a.id,
      projectId: a.projectId,
      projectName: a.project?.name || "Bench",
      projectCode: a.project?.projectCode || "BENCH",
      reportingManagerName:
        a.reportingManagerId === employeeId && fallbackManagerName
          ? fallbackManagerName
          : a.reportingManager.displayName,
      allocationPercentage: Number(a.allocationPercentage),
      allocationStatus: a.allocationStatus,
      startDate: a.startDate.toISOString(),
      endDate: a.endDate?.toISOString() || null,
    }));

    const totalAllocation = data.reduce(
      (sum, a) => sum + a.allocationPercentage,
      0
    );

    return { success: true, data: { allocations: data, totalAllocation } };
  } catch (error) {
    console.error("getEmployeeAllocations error:", error);
    return { success: false, error: "Failed to load allocations" };
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Profile
// ─────────────────────────────────────────────────────────────────────────────

export async function getEmployeeProfile(employeeId: string) {
  try {
    const user = await prisma.user.findUnique({
      where: { id: employeeId },
      include: {
        department: true,
        designation: true,
        country: true,
        userRoles: { include: { role: true } },
        employeeReporting: {
          where: { isActive: true },
          include: { manager: true },
          take: 1,
          orderBy: { effectiveFrom: "desc" },
        },
      },
    });

    if (!user) {
      return { success: false, error: "Employee not found" };
    }

    const reportingManager = user.employeeReporting[0]?.manager || null;

    return {
      success: true,
      data: {
        id: user.id,
        employeeCode: user.employeeCode,
        firstName: user.firstName,
        lastName: user.lastName,
        displayName: user.displayName,
        email: user.email,
        phone: user.phone,
        employmentType: user.employmentType,
        status: user.status,
        joiningDate: user.joiningDate.toISOString(),
        department: user.department.name,
        designation: user.designation.name,
        country: user.country.name,
        roles: user.userRoles.map((ur) => ur.role.name),
        skills: user.skills,
        reportingManager: reportingManager
          ? {
              id: reportingManager.id,
              name: reportingManager.displayName,
              email: reportingManager.email,
            }
          : null,
      },
    };
  } catch (error) {
    console.error("getEmployeeProfile error:", error);
    return { success: false, error: "Failed to load profile" };
  }
}

export async function updateEmployeeProfile(
  employeeId: string,
  formData: unknown
) {
  try {
    const parsed = UpdateProfileSchema.safeParse(formData);
    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.issues.map((i) => i.message).join(", "),
      };
    }

    await prisma.user.update({
      where: { id: employeeId },
      data: {
        phone: parsed.data.phone,
        skills: parsed.data.skills,
      },
    });

    revalidatePath("/dashboard/employee/profile");
    return { success: true };
  } catch (error) {
    console.error("updateEmployeeProfile error:", error);
    return { success: false, error: "Failed to update profile" };
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Notifications
// ─────────────────────────────────────────────────────────────────────────────

export async function getEmployeeNotifications(employeeId: string) {
  try {
    const notifications = await prisma.notification.findMany({
      where: {
        userId: employeeId,
        isActive: true,
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    });

    return {
      success: true,
      data: notifications.map((n) => ({
        id: n.id,
        title: n.title,
        message: n.message,
        type: n.type,
        status: n.status,
        createdAt: n.createdAt.toISOString(),
        readAt: n.readAt?.toISOString() || null,
      })),
    };
  } catch (error) {
    console.error("getEmployeeNotifications error:", error);
    return { success: false, error: "Failed to load notifications" };
  }
}

export async function markNotificationRead(notificationId: string) {
  try {
    await prisma.notification.update({
      where: { id: notificationId },
      data: {
        status: NotificationStatus.READ,
        readAt: new Date(),
      },
    });

    revalidatePath("/dashboard/employee/notifications");
    return { success: true };
  } catch (error) {
    console.error("markNotificationRead error:", error);
    return { success: false, error: "Failed to mark notification as read" };
  }
}

export async function markAllNotificationsRead(employeeId: string) {
  try {
    await prisma.notification.updateMany({
      where: {
        userId: employeeId,
        status: { in: [NotificationStatus.PENDING, NotificationStatus.SENT] },
        isActive: true,
      },
      data: {
        status: NotificationStatus.READ,
        readAt: new Date(),
      },
    });

    revalidatePath("/dashboard/employee/notifications");
    return { success: true };
  } catch (error) {
    console.error("markAllNotificationsRead error:", error);
    return { success: false, error: "Failed to mark all as read" };
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Weekly Timesheet
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Computes the Monday..Sunday range for a given date
 */
function getWeekBoundaries(date: Date) {
  const d = new Date(date);
  const dayOfWeek = d.getDay();
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const weekStart = new Date(d);
  weekStart.setDate(d.getDate() + diffToMonday);
  weekStart.setHours(0, 0, 0, 0);

  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekStart.getDate() + 6);
  weekEnd.setHours(23, 59, 59, 999);

  return { weekStart, weekEnd };
}

/**
 * Get or create a timesheet for the given week.
 * Auto-fills holidays and approved leaves.
 */
export async function getTimesheetForWeek(
  employeeId: string,
  weekStartStr?: string
) {
  try {
    const baseDate = weekStartStr ? new Date(weekStartStr) : new Date();
    const { weekStart, weekEnd } = getWeekBoundaries(baseDate);

    // Get employee + country policy
    const employee = await prisma.user.findUnique({
      where: { id: employeeId },
      include: {
        country: {
          include: { policies: { where: { isActive: true } } },
        },
      },
    });

    if (!employee) {
      return { success: false, error: "Employee not found" };
    }

    const policy = employee.country.policies[0];
    const weeklyHours = policy ? Number(policy.weeklyHours) : 40;
    const workingHoursPerDay = policy ? Number(policy.workingHoursPerDay) : 8;
    const weekendDaysStr = policy?.weekendDays || "saturday,sunday";
    const weekendDays = weekendDaysStr.toLowerCase().split(",").map((d) => d.trim());

    // Holidays for this week
    const holidays = await prisma.holidayCalendar.findMany({
      where: {
        countryId: employee.countryId,
        isActive: true,
        holidayDate: { gte: weekStart, lte: weekEnd },
      },
    });

    const holidayMap = new Map(
      holidays.map((h) => [h.holidayDate.toISOString().split("T")[0], h.holidayName])
    );

    // Approved or Pending leaves for this week
    const approvedLeaves = await prisma.leaveRequest.findMany({
      where: {
        employeeId,
        status: { in: [LeaveStatus.APPROVED, LeaveStatus.PENDING] },
        isActive: true,
        fromDate: { lte: weekEnd },
        toDate: { gte: weekStart },
      },
    });

    // Build a set of leave dates using local date format
    const leaveDates = new Set<string>();
    const formatLocalDate = (date: Date) => {
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const day = String(date.getDate()).padStart(2, '0');
      return `${year}-${month}-${day}`;
    };

    for (const leave of approvedLeaves) {
      const start = new Date(Math.max(leave.fromDate.getTime(), weekStart.getTime()));
      const end = new Date(Math.min(leave.toDate.getTime(), weekEnd.getTime()));
      const cursor = new Date(start);
      while (cursor <= end) {
        leaveDates.add(formatLocalDate(cursor));
        cursor.setDate(cursor.getDate() + 1);
      }
    }

    // Get or create timesheet header
    let header = await prisma.timesheetHeader.findFirst({
      where: {
        employeeId,
        weekStart,
        isActive: true,
      },
      include: {
        days: {
          include: {
            entries: {
              include: {
                project: true,
                projectActivity: true,
                workLocation: true,
                shift: true,
                category: true,
              },
              where: { isActive: true },
            },
          },
          where: { isActive: true },
          orderBy: { workDate: "asc" },
        },
      },
    });

    if (!header) {
      // Create header + 7 days (Mon-Sun)
      header = await prisma.timesheetHeader.create({
        data: {
          employeeId,
          weekStart,
          weekEnd,
          expectedHours: weeklyHours,
          submittedHours: 0,
          status: TimesheetStatus.DRAFT,
          days: {
            create: Array.from({ length: 7 }, (_, i) => {
              const date = new Date(weekStart);
              date.setDate(weekStart.getDate() + i);
              const dateStr = formatLocalDate(date);
              const dayName = date.toLocaleDateString("en-US", { weekday: "long" }).toLowerCase();
              const isWeekend = weekendDays.includes(dayName);
              const isHoliday = holidayMap.has(dateStr);
              const isLeave = leaveDates.has(dateStr);

              return {
                workDate: date,
                expectedHours: isWeekend || isHoliday || isLeave ? 0 : workingHoursPerDay,
                loggedHours: (isHoliday && !isWeekend) || isLeave ? workingHoursPerDay : 0,
                isHoliday: isHoliday,
                isLeave: isLeave,
                holidayName: holidayMap.get(dateStr) || null,
              };
            }),
          },
        },
        include: {
          days: {
            include: {
              entries: {
                include: {
                  project: true,
                  projectActivity: true,
                  workLocation: true,
                  shift: true,
                  category: true,
                },
                where: { isActive: true },
              },
            },
            where: { isActive: true },
            orderBy: { workDate: "asc" },
          },
        },
      });
    } else if (isEditableTimesheetStatus(header.status)) {
      // Normalize each day of an editable timesheet against the CURRENT country
      // policy. This keeps holidays/approved leave in sync AND heals drafts that
      // were created under a policy that has since changed (e.g. a different
      // workingHoursPerDay), so the stored expected hours never drift from the
      // policy the employee is actually held to.
      for (const day of header.days) {
        const dateStr = formatLocalDate(day.workDate);
        const dayName = day.workDate
          .toLocaleDateString("en-US", { weekday: "long" })
          .toLowerCase();
        const isWeekend = weekendDays.includes(dayName);
        const isHoliday = holidayMap.has(dateStr);
        const isLeave = leaveDates.has(dateStr);
        const holidayName = isHoliday
          ? holidayMap.get(dateStr) || "Holiday"
          : null;

        // Canonical values derived from the current policy.
        const expectedHours =
          isWeekend || isHoliday || isLeave ? 0 : workingHoursPerDay;
        // Holidays and approved leave are auto-filled so they count toward the
        // week. For all other days, derive logged hours from the actual entries
        // rather than preserving the stored value. This heals days that were
        // previously auto-filled for a pending leave which has since been
        // rejected/cancelled: with isLeave now false and no real entries, the
        // stale auto-filled hours correctly drop back to 0.
        const actualEntryHours = day.entries.reduce(
          (sum, e) => sum + Number(e.hours),
          0
        );
        const loggedHours =
          (isHoliday && !isWeekend) || isLeave ? workingHoursPerDay : actualEntryHours;

        const needsUpdate =
          day.isHoliday !== isHoliday ||
          day.isLeave !== isLeave ||
          day.holidayName !== holidayName ||
          Number(day.expectedHours) !== expectedHours ||
          Number(day.loggedHours) !== loggedHours;

        if (needsUpdate) {
          await prisma.timesheetDay.update({
            where: { id: day.id },
            data: {
              isHoliday,
              isLeave,
              holidayName,
              expectedHours,
              loggedHours,
            },
          });
          day.isHoliday = isHoliday;
          day.isLeave = isLeave;
          day.holidayName = holidayName;
          day.expectedHours = expectedHours as any;
          day.loggedHours = loggedHours as any;
        }
      }

      // Re-calculate timesheetHeader expectedHours based on updated days
      const updatedExpectedHours = header.days.reduce(
        (sum, d) => sum + Number(d.expectedHours),
        0
      );
      if (Number(header.expectedHours) !== updatedExpectedHours) {
        await prisma.timesheetHeader.update({
          where: { id: header.id },
          data: { expectedHours: updatedExpectedHours }
        });
        header.expectedHours = updatedExpectedHours as any;
      }
    }

    // Get employee allocations for project dropdowns
    const allocations = await prisma.employeeAllocation.findMany({
      where: {
        employeeId,
        isActive: true,
      },
      include: {
        project: {
          include: {
            deliveryManager: true,
          },
        },
      },
    });

    const isBench = allocations.some(
      (a) => a.allocationStatus === AllocationStatus.BENCH
    );

    // Get user's active reporting manager for self-approval prevention
    const reporting = await prisma.employeeReporting.findFirst({
      where: {
        employeeId,
        isActive: true,
      },
      include: { manager: true },
      orderBy: { effectiveFrom: "desc" },
    });
    let lineManagerName = reporting?.manager?.displayName || null;
    if (!lineManagerName) {
      const ceo = await prisma.user.findFirst({
        where: { employeeCode: "E-US0101" },
      });
      lineManagerName = ceo ? `${ceo.displayName} (CEO)` : "Admin / Finance";
    }

    const allocatedProjectsRaw = allocations
      .filter((a) => a.allocationStatus === AllocationStatus.PROJECT && a.project)
      .map((a) => ({
        id: a.project!.id,
        name: a.project!.name,
        projectCode: a.project!.projectCode,
        deliveryManagerId: a.project!.deliveryManagerId,
        deliveryManagerName: a.project!.deliveryManager?.displayName || null,
      }));

    // If the employee is the Delivery Manager of any active projects, include them as well
    const dmProjects = await prisma.project.findMany({
      where: {
        deliveryManagerId: employeeId,
        isActive: true,
      },
      include: {
        deliveryManager: true,
      },
    });

    for (const dp of dmProjects) {
      if (!allocatedProjectsRaw.some((p) => p.id === dp.id)) {
        allocatedProjectsRaw.push({
          id: dp.id,
          name: dp.name,
          projectCode: dp.projectCode,
          deliveryManagerId: dp.deliveryManagerId,
          deliveryManagerName: dp.deliveryManager?.displayName || null,
        });
      }
    }

    if (isBench || allocatedProjectsRaw.length === 0) {
      const benchProject = await prisma.project.findFirst({
        where: { projectCode: "BENCH", isActive: true },
        include: { deliveryManager: true },
      });

      if (benchProject && !allocatedProjectsRaw.some((p) => p.id === benchProject.id)) {
        allocatedProjectsRaw.push({
          id: benchProject.id,
          name: benchProject.name,
          projectCode: benchProject.projectCode,
          deliveryManagerId: benchProject.deliveryManagerId,
          deliveryManagerName: lineManagerName,
        });
      }
    }

    // Resolve final allocatedProjects ensuring self-approval prevention is reflected in the UI
    const allocatedProjects = allocatedProjectsRaw.map((p) => {
      const isSelfDM = p.deliveryManagerId === employeeId;
      return {
        id: p.id,
        name: p.name,
        projectCode: p.projectCode,
        deliveryManagerName: isSelfDM ? lineManagerName : p.deliveryManagerName,
      };
    });

    // Get project activities for the allocated projects
    const projectActivities = await prisma.projectActivity.findMany({
      where: {
        projectId: { in: allocatedProjects.map((p) => p.id) },
        isActive: true,
      },
      orderBy: { name: "asc" },
    });

    // Calculate totals
    const totalLoggedHours = header.days.reduce(
      (sum, d) => sum + Number(d.loggedHours),
      0
    );

    const isOverdue = header.status === TimesheetStatus.DRAFT && new Date(header.weekEnd) < new Date();

    const [shiftOptions, locationOptions, categoryOptions] = await Promise.all([
      prisma.shiftOption.findMany({
        where: { isActive: true },
        orderBy: { name: "asc" },
      }),
      prisma.locationOption.findMany({
        where: { isActive: true },
        orderBy: { name: "asc" },
      }),
      prisma.categoryOption.findMany({
        where: { isActive: true },
        orderBy: { name: "asc" },
      }),
    ]);
    
    return {
      success: true,
      data: {
        header: {
          id: header.id,
          weekStart: header.weekStart.toISOString(),
          weekEnd: header.weekEnd.toISOString(),
          expectedHours: Number(header.expectedHours),
          submittedHours: totalLoggedHours,
          status: isOverdue ? "OVERDUE" : header.status,
        },
        days: header.days.map((d) => ({
          id: d.id,
          workDate: d.workDate.toISOString(),
          expectedHours: Number(d.expectedHours),
          loggedHours: Number(d.loggedHours),
          isHoliday: d.isHoliday,
          isLeave: d.isLeave,
          holidayName: d.holidayName,
          entries: d.entries.map((e) => ({
            id: e.id,
            projectId: e.projectId,
            projectName: e.project?.name || null,
            projectActivityId: e.projectActivityId,
            projectActivityName: e.projectActivity?.name || null,
            billingType: e.billingType,
            hours: Number(e.hours),
            description: e.description,
            workLocation: e.workLocation?.code || "OFFSHORE",
            shift: e.shift?.code || "DAY",
            category: e.category?.code || "PROJECT_DELIVERY",
            workLocationId: e.workLocationId,
            shiftId: e.shiftId,
            categoryId: e.categoryId,
            workItemId: e.workItemId,
          })),
        })),
        allocatedProjects,
        projectActivities: projectActivities.map((pa) => ({
          id: pa.id,
          projectId: pa.projectId,
          name: pa.name,
        })),
        shiftOptions: shiftOptions.map((so) => ({
          id: so.id,
          code: so.code,
          name: so.name,
        })),
        locationOptions: locationOptions.map((lo) => ({
          id: lo.id,
          code: lo.code,
          name: lo.name,
        })),
        categoryOptions: categoryOptions.map((co) => ({
          id: co.id,
          code: co.code,
          name: co.name,
        })),
        isBench,
        weeklyHours,
        workingHoursPerDay,
        weekendDays,
      },
    };
  } catch (error) {
    console.error("getTimesheetForWeek error:", error);
    return { success: false, error: "Failed to load timesheet" };
  }
}

/**
 * Save timesheet entries as a draft (no validation enforced).
 */
export async function saveTimesheetDraft(formData: unknown) {
  try {
    const parsed = SaveTimesheetDraftSchema.safeParse(formData);
    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.issues.map((i) => i.message).join(", "),
      };
    }

    const { timesheetHeaderId, entries } = parsed.data;

    // Verify header exists and is in DRAFT status
    const header = await prisma.timesheetHeader.findUnique({
      where: { id: timesheetHeaderId },
      include: { days: { where: { isActive: true } } },
    });

    if (!header) {
      return { success: false, error: "Timesheet not found" };
    }

    if (!isEditableTimesheetStatus(header.status)) {
      return {
        success: false,
        error: "Timesheet cannot be edited in its current status",
      };
    }

    // Delete existing entries for days that have new entries
    const dayIds = [...new Set(entries.map((e) => e.dayId))];
    await prisma.timesheetEntry.deleteMany({
      where: {
        dayId: { in: dayIds },
      },
    });

    // Create new entries
    if (entries.length > 0) {
      await prisma.timesheetEntry.createMany({
        data: entries.map((e) => ({
          dayId: e.dayId,
          projectId: e.projectId,
          projectActivityId: e.projectActivityId,
          billingType: e.billingType,
          hours: e.hours,
          description: e.description,
          workLocationId: e.workLocationId,
          shiftId: e.shiftId,
          categoryId: e.categoryId,
          approvalStatus: ApprovalStatus.PENDING,
          workItemId: e.workItemId || null,
        })),
      });
    }

    // Update day logged hours
    for (const dayId of dayIds) {
      const dayEntries = entries.filter((e) => e.dayId === dayId);
      const totalHours = dayEntries.reduce((sum, e) => sum + e.hours, 0);

      await prisma.timesheetDay.update({
        where: { id: dayId },
        data: { loggedHours: totalHours },
      });
    }

    // Update header total
    const allDays = await prisma.timesheetDay.findMany({
      where: { timesheetId: timesheetHeaderId, isActive: true },
    });
    const totalSubmitted = allDays.reduce(
      (sum, d) => sum + Number(d.loggedHours),
      0
    );
    await prisma.timesheetHeader.update({
      where: { id: timesheetHeaderId },
      data: { submittedHours: totalSubmitted },
    });

    revalidatePath("/dashboard/employee/timesheets");
    return { success: true };
  } catch (error) {
    console.error("saveTimesheetDraft error:", error);
    return { success: false, error: "Failed to save draft" };
  }
}

/**
 * Submit timesheet — validates totals, splits by project, creates approvals.
 */
export async function submitTimesheet(timesheetHeaderId: string) {
  try {
    const header = await prisma.timesheetHeader.findUnique({
      where: { id: timesheetHeaderId },
      include: {
        days: {
          where: { isActive: true },
          include: {
            entries: { where: { isActive: true } },
          },
        },
        employee: {
          include: {
            country: {
              include: { policies: { where: { isActive: true } } },
            },
          },
        },
      },
    });

    if (!header) {
      return { success: false, error: "Timesheet not found" };
    }

    if (!isEditableTimesheetStatus(header.status)) {
      return {
        success: false,
        error: "Timesheet cannot be submitted in its current status",
      };
    }

    // Validate weekly total
    const totalLogged = header.days.reduce(
      (sum, d) => sum + Number(d.loggedHours),
      0
    );
    const expectedHours = Number(header.expectedHours);

    if (totalLogged < expectedHours) {
      return {
        success: false,
        error: `Total logged hours (${totalLogged}) is less than expected (${expectedHours})`,
      };
    }

    // Validate daily totals
    const policy = header.employee.country.policies[0];
    const maxDailyHours = policy ? Number(policy.workingHoursPerDay) : 8;

    for (const day of header.days) {
      if (!day.isHoliday && !day.isLeave) {
        const dayTotal = Number(day.loggedHours);
        if (dayTotal > maxDailyHours) {
          const dateStr = day.workDate.toLocaleDateString("en-US", {
            weekday: "long",
          });
          return {
            success: false,
            error: `${dateStr} exceeds maximum ${maxDailyHours} hours (logged: ${dayTotal})`,
          };
        }
      }
    }

    // Split entries by project for approval routing
    const allEntries = header.days.flatMap((d) => d.entries);
    const projectGroups = new Map<string, string[]>();

    for (const entry of allEntries) {
      const key = entry.projectId || "BENCH";
      if (!projectGroups.has(key)) {
        projectGroups.set(key, []);
      }
      projectGroups.get(key)!.push(entry.id);
    }

    // Create approval records per project
    for (const [projectKey, entryIds] of projectGroups) {
      let approverId: string | null = null;

      if (projectKey !== "BENCH") {
        // Get project's delivery manager
        const project = await prisma.project.findUnique({
          where: { id: projectKey },
        });
        approverId = project?.deliveryManagerId || null;
      }

      // Prevent self-approval or handle bench fallback
      if (!approverId || approverId === header.employeeId) {
        // Resolve active reporting manager (Bench or Org)
        const reporting = await prisma.employeeReporting.findFirst({
          where: {
            employeeId: header.employeeId,
            isActive: true,
          },
          orderBy: { effectiveFrom: "desc" },
        });
        approverId = reporting?.managerId || null;

        // Fallback to CEO
        if (!approverId) {
          const ceo = await prisma.user.findFirst({
            where: { employeeCode: "E-US0101" },
          });
          approverId = ceo?.id || null;
        }
      }

      if (approverId) {
        // Create header-level approval
        await prisma.timesheetApproval.create({
          data: {
            timesheetHeaderId: header.id,
            approverId,
            status: ApprovalStatus.PENDING,
          },
        });
      }
    }

    // Update header status
    await prisma.timesheetHeader.update({
      where: { id: timesheetHeaderId },
      data: {
        status: TimesheetStatus.SUBMITTED,
        submittedAt: new Date(),
        submittedHours: totalLogged,
      },
    });

    revalidatePath("/dashboard/employee/timesheets");
    return { success: true };
  } catch (error) {
    console.error("submitTimesheet error:", error);
    return { success: false, error: "Failed to submit timesheet" };
  }
}

/**
 * Get past timesheet history for the employee.
 */
export async function getTimesheetHistory(employeeId: string) {
  try {
    const timesheets = await prisma.timesheetHeader.findMany({
      where: {
        employeeId,
        isActive: true,
      },
      orderBy: { weekStart: "desc" },
      take: 20,
      include: {
        days: {
          where: { isActive: true },
          select: { loggedHours: true, isHoliday: true, isLeave: true },
        },
      },
    });

    return {
      success: true,
      data: timesheets.map((t) => {
        // Hours auto-filled for holidays / approved leave count toward logged
        // but not toward expected; surface them so the logged/expected ratio is
        // explainable in the history list.
        const coveredHours = t.days.reduce(
          (sum, d) =>
            sum + (d.isHoliday || d.isLeave ? Number(d.loggedHours) : 0),
          0
        );
        return {
          id: t.id,
          weekStart: t.weekStart.toISOString(),
          weekEnd: t.weekEnd.toISOString(),
          expectedHours: Number(t.expectedHours),
          submittedHours: Number(t.submittedHours),
          coveredHours,
          status: t.status,
          submittedAt: t.submittedAt?.toISOString() || null,
        };
      }),
    };
  } catch (error) {
    console.error("getTimesheetHistory error:", error);
    return { success: false, error: "Failed to load timesheet history" };
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// AI Timesheet Suggestions (Phase: assists draft only — never auto-submits)
//
// Architecture note: the SERVER owns every business rule. It decides which
// projects to log against and how hours are split (by allocation %, capped by
// country policy). Azure OpenAI is
// used solely to draft human-readable descriptions. No AI tables are created.
// ─────────────────────────────────────────────────────────────────────────────

export interface SuggestedTimesheetEntry {
  projectId: string;
  projectActivityId: string;
  billingType: "BILLABLE" | "NON_BILLABLE";
  hours: number;
  description: string;
}

/**
 * Generate AI-assisted draft entries for every empty working day of a timesheet.
 *
 * Returns suggestions keyed by dayId. The caller (client) merges these into the
 * editable grid for the employee to review and adjust before saving/submitting.
 */
export async function suggestTimesheetEntries(formData: unknown) {
  try {
    const parsed = SuggestTimesheetSchema.safeParse(formData);
    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.issues.map((i) => i.message).join(", "),
      };
    }

    const { timesheetHeaderId } = parsed.data;

    // RBAC: only the owning employee may generate suggestions for their sheet.
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return { success: false, error: "Not authenticated" };
    }

    const header = await prisma.timesheetHeader.findUnique({
      where: { id: timesheetHeaderId },
      include: {
        days: {
          where: { isActive: true },
          orderBy: { workDate: "asc" },
          include: { entries: { where: { isActive: true } } },
        },
        employee: {
          include: {
            country: { include: { policies: { where: { isActive: true } } } },
          },
        },
      },
    });

    if (!header) {
      return { success: false, error: "Timesheet not found" };
    }
    if (header.employeeId !== currentUser.id) {
      return { success: false, error: "Not authorized for this timesheet" };
    }
    if (!isEditableTimesheetStatus(header.status)) {
      return {
        success: false,
        error: "Suggestions are only available for editable timesheets",
      };
    }

    const policy = header.employee.country.policies[0];
    const workingHoursPerDay = policy ? Number(policy.workingHoursPerDay) : 8;
    const weekendDays = (policy?.weekendDays || "saturday,sunday")
      .toLowerCase()
      .split(",")
      .map((d) => d.trim());

    // Resolve the projects the employee can legitimately log against, with their
    // activities. Mirrors the timesheet's allocation logic (PROJECT allocations,
    // with a BENCH fallback) so we never suggest an unauthorized project.
    const allocations = await prisma.employeeAllocation.findMany({
      where: {
        employeeId: header.employeeId,
        isActive: true,
        allocationStatus: AllocationStatus.PROJECT,
      },
      include: { project: true },
    });

    let suggestableProjects = allocations
      .filter((a) => a.project)
      .map((a) => ({
        projectId: a.project!.id,
        projectName: a.project!.name,
        weight: Number(a.allocationPercentage) || 0,
      }));

    if (suggestableProjects.length === 0) {
      const benchProject = await prisma.project.findFirst({
        where: { projectCode: "BENCH", isActive: true },
      });
      if (benchProject) {
        suggestableProjects = [
          {
            projectId: benchProject.id,
            projectName: benchProject.name,
            weight: 100,
          },
        ];
      }
    }

    if (suggestableProjects.length === 0) {
      return {
        success: false,
        error: "No active project allocation found to base suggestions on",
      };
    }

    const projectIds = suggestableProjects.map((p) => p.projectId);
    const activities = await prisma.projectActivity.findMany({
      where: { projectId: { in: projectIds }, isActive: true },
      orderBy: { name: "asc" },
    });

    const activitiesByProject = new Map<string, ActivityChoice[]>();
    for (const a of activities) {
      const list = activitiesByProject.get(a.projectId) ?? [];
      list.push({
        id: a.id,
        name: a.name,
      });
      activitiesByProject.set(a.projectId, list);
    }

    // Only suggest for projects that actually have a usable activity.
    const projectsWithActivity = suggestableProjects
      .map((p) => ({
        ...p,
        defaultActivity: pickDefaultActivity(
          activitiesByProject.get(p.projectId) ?? []
        ),
      }))
      .filter((p) => p.defaultActivity !== null);

    if (projectsWithActivity.length === 0) {
      return {
        success: false,
        error: "Allocated projects have no activities configured",
      };
    }

    const dailyHours = distributeDailyHours(
      workingHoursPerDay,
      projectsWithActivity.map((p) => p.weight)
    );

    // Build draft entries for each EMPTY working day (skip weekends, holidays,
    // approved leave, and any day the employee already filled).
    const suggestions: { dayId: string; entries: SuggestedTimesheetEntry[] }[] =
      [];
    const slots: DescriptionSlot[] = [];

    for (const day of header.days) {
      const weekday = day.workDate
        .toLocaleDateString("en-US", { weekday: "long" })
        .toLowerCase();
      const isWeekend = weekendDays.includes(weekday);

      if (
        isWeekend ||
        day.isHoliday ||
        day.isLeave ||
        day.entries.length > 0
      ) {
        continue;
      }

      const entries: SuggestedTimesheetEntry[] = [];
      projectsWithActivity.forEach((project, idx) => {
        const hours = dailyHours[idx];
        if (hours <= 0) return;
        const activity = project.defaultActivity!;
        const slotId = `${day.id}#${project.projectId}`;

        entries.push({
          projectId: project.projectId,
          projectActivityId: activity.id,
          billingType: "BILLABLE",
          hours,
          description: "",
        });

        slots.push({
          slotId,
          weekday: day.workDate.toLocaleDateString("en-US", {
            weekday: "long",
          }),
          projectName: project.projectName,
          activityName: activity.name,
          billingType: "BILLABLE",
        });
      });

      if (entries.length > 0) {
        suggestions.push({ dayId: day.id, entries });
      }
    }

    if (suggestions.length === 0) {
      return {
        success: true,
        data: { suggestions: [], filledDays: 0, aiEnabled: false },
      };
    }

    // Gather the employee's real recent descriptions to anchor the model's tone.
    const recentEntries = await prisma.timesheetEntry.findMany({
      where: {
        day: { timesheet: { employeeId: header.employeeId } },
        isActive: true,
        description: { not: "" },
      },
      include: { project: true, projectActivity: true },
      orderBy: { createdAt: "desc" },
      take: 12,
    });

    const recentDescriptions = recentEntries
      .filter((e) => e.description && e.description !== "—")
      .map((e) => ({
        projectName: e.project?.name ?? "",
        activityName: e.projectActivity?.name ?? "",
        description: e.description,
      }));

    const descriptions = await generateEntryDescriptions(slots, {
      employeeName: header.employee.firstName,
      recentDescriptions,
    });

    // Attach descriptions back to the matching entries.
    for (const day of suggestions) {
      for (const entry of day.entries) {
        const slotId = `${day.dayId}#${entry.projectId}`;
        entry.description =
          descriptions[slotId] || `Worked on ${entry.projectId}`;
      }
    }

    // Audit the AI assist (DoD: audit logging).
    await prisma.auditLog.create({
      data: {
        userId: currentUser.id,
        entity: "TimesheetHeader",
        entityId: header.id,
        action: "AI_SUGGEST_ENTRIES",
        newValue: {
          filledDays: suggestions.length,
          aiEnabled: isAzureOpenAIConfigured(),
        },
      },
    });

    return {
      success: true,
      data: {
        suggestions,
        filledDays: suggestions.length,
        aiEnabled: isAzureOpenAIConfigured(),
      },
    };
  } catch (error) {
    console.error("suggestTimesheetEntries error:", error);
    return { success: false, error: "Failed to generate suggestions" };
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Leave
// ─────────────────────────────────────────────────────────────────────────────

export async function getLeaveTypes(countryId: string) {
  try {
    const types = await prisma.leaveType.findMany({
      where: { countryId, isActive: true },
      orderBy: { name: "asc" },
    });

    return {
      success: true,
      data: types.map((t) => ({
        id: t.id,
        code: t.code,
        name: t.name,
        isPaid: t.isPaid,
      })),
    };
  } catch (error) {
    console.error("getLeaveTypes error:", error);
    return { success: false, error: "Failed to load leave types" };
  }
}

export async function getLeaveHistory(employeeId: string) {
  try {
    const leaves = await prisma.leaveRequest.findMany({
      where: { employeeId, isActive: true },
      include: {
        leaveType: true,
        approvedBy: true,
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    });

    return {
      success: true,
      data: leaves.map((l) => ({
        id: l.id,
        leaveType: l.leaveType.name,
        fromDate: l.fromDate.toISOString(),
        toDate: l.toDate.toISOString(),
        totalDays: Number(l.totalDays),
        reason: l.reason,
        status: l.status,
        approvedBy: l.approvedBy?.displayName || null,
        createdAt: l.createdAt.toISOString(),
      })),
    };
  } catch (error) {
    console.error("getLeaveHistory error:", error);
    return { success: false, error: "Failed to load leave history" };
  }
}

export async function applyLeave(formData: unknown) {
  try {
    const parsed = LeaveRequestSchema.safeParse(formData);
    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.issues.map((i) => i.message).join(", "),
      };
    }

    const { employeeId, leaveTypeId, fromDate, toDate, totalDays, reason } =
      parsed.data;

    // Parse dates ensuring local calendar boundaries are preserved
    const parseLocalDate = (dateStr: string) => {
      const parts = dateStr.split('T')[0].split('-');
      // constructor new Date(year, monthIndex, day) in local time
      return new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    };

    const fromDateObj = parseLocalDate(fromDate);
    const toDateObj = parseLocalDate(toDate);

    // Check for overlapping leaves
    const overlap = await prisma.leaveRequest.findFirst({
      where: {
        employeeId,
        isActive: true,
        status: { in: [LeaveStatus.PENDING, LeaveStatus.APPROVED] },
        fromDate: { lte: toDateObj },
        toDate: { gte: fromDateObj },
      },
    });

    if (overlap) {
      return {
        success: false,
        error: "You already have a leave request for overlapping dates",
      };
    }

    await prisma.leaveRequest.create({
      data: {
        employeeId,
        leaveTypeId,
        fromDate: fromDateObj,
        toDate: toDateObj,
        totalDays,
        reason: reason || null,
        status: LeaveStatus.PENDING,
      },
    });

    revalidatePath("/dashboard/employee/leave");
    return { success: true };
  } catch (error) {
    console.error("applyLeave error:", error);
    return { success: false, error: "Failed to apply for leave" };
  }
}

export async function cancelLeave(leaveRequestId: string) {
  try {
    const leave = await prisma.leaveRequest.findUnique({
      where: { id: leaveRequestId },
    });

    if (!leave) {
      return { success: false, error: "Leave request not found" };
    }

    if (leave.status !== LeaveStatus.PENDING) {
      return {
        success: false,
        error: "Only pending leave requests can be cancelled",
      };
    }

    await prisma.leaveRequest.update({
      where: { id: leaveRequestId },
      data: { status: LeaveStatus.CANCELLED },
    });

    revalidatePath("/dashboard/employee/leave");
    return { success: true };
  } catch (error) {
    console.error("cancelLeave error:", error);
    return { success: false, error: "Failed to cancel leave" };
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Expenses
// ─────────────────────────────────────────────────────────────────────────────

export async function getExpenseHistory(employeeId: string) {
  try {
    const expenses = await prisma.expense.findMany({
      where: { employeeId, isActive: true },
      include: {
        project: true,
        currency: true,
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    });

    return {
      success: true,
      data: expenses.map((e) => ({
        id: e.id,
        expenseType: e.expenseType,
        amount: Number(e.amount),
        currency: e.currency.symbol,
        currencyCode: e.currency.code,
        projectName: e.project?.name || "N/A",
        description: e.description,
        status: e.status,
        expenseDate: e.expenseDate.toISOString(),
        createdAt: e.createdAt.toISOString(),
      })),
    };
  } catch (error) {
    console.error("getExpenseHistory error:", error);
    return { success: false, error: "Failed to load expenses" };
  }
}

export async function submitExpense(formData: unknown) {
  try {
    const parsed = ExpenseSchema.safeParse(formData);
    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.issues.map((i) => i.message).join(", "),
      };
    }

    const { employeeId, projectId, expenseDate, expenseType, amount, currencyId, description } =
      parsed.data;

    await prisma.expense.create({
      data: {
        employeeId,
        projectId: projectId || null,
        expenseDate: new Date(expenseDate),
        expenseType,
        amount,
        currencyId,
        description: description || null,
        status: ExpenseStatus.PENDING,
      },
    });

    revalidatePath("/dashboard/employee/expenses");
    return { success: true };
  } catch (error) {
    console.error("submitExpense error:", error);
    return { success: false, error: "Failed to submit expense" };
  }
}

/**
 * Get available currencies for expense submission
 */
export async function getCurrencies() {
  try {
    const currencies = await prisma.currency.findMany({
      where: { isActive: true },
      orderBy: { code: "asc" },
    });

    return {
      success: true,
      data: currencies.map((c) => ({
        id: c.id,
        code: c.code,
        name: c.name,
        symbol: c.symbol,
      })),
    };
  } catch (error) {
    console.error("getCurrencies error:", error);
    return { success: false, error: "Failed to load currencies" };
  }
}
