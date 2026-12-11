"use server";
import { loadApprovalLabels } from "../lib/timesheets/approvalPreview";
import { findActiveProjectsLedBy } from "../lib/projects/repository";
import { validateTaskAssignments } from "../lib/tasks/repository";

import { createSubmissionApprovals } from "../lib/timesheets/approvalService";
import { requireActionAccess } from "../lib/auth/actionAuthorization";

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
import { getSystemSetting, getTimesheetStartDate } from "@/lib/settings";
import { calculateDayHours, formatLocalDate, getWeekBoundaries } from "../lib/timesheets/calendar";
import { coverageForDate, isWeekOff, leaveDescription, WEEK_OFF_CODE_PREFIX } from "../lib/leave/rules";
import { readActiveLeave, readLeaveCalendar } from "../lib/leave/repository";
import { bookTimeOff } from "../lib/leave/service";
import { loadTimesheetHistory } from "../lib/timesheets/loadHistory";
import { countOverdueTimesheets } from "../lib/timesheets/historyService";
import {
  buildProjectDayRules,
  entriesAfterAllocationEnd,
  isProjectOpenOn,
  lastAllocatedDay,
  type ProjectDayRules,
} from "../lib/timesheets/allocationEndDates";

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────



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

const ExpenseSchema = z.object({
  employeeId: z.string().min(1, "Employee is required"),
  projectId: z.string().nullable().optional(),
  expenseDate: z.string().min(1, "Date is required"),
  expenseType: z.string().min(1, "Type is required"),
  amount: z.number().min(0.01, "Amount must be greater than 0"),
  currencyId: z.string().min(1, "Currency is required"),
  description: z.string().optional(),
});


const SuggestTimesheetSchema = z.object({
  timesheetHeaderId: z.string().min(1, "Timesheet header ID is required"),
});

const CopyPreviousWeekSchema = z.object({
  timesheetHeaderId: z.string().min(1, "Timesheet header ID is required"),
  mode: z.enum(["STRUCTURE_ONLY", "STRUCTURE_AND_HOURS"]).default("STRUCTURE_ONLY"),
});

// ─────────────────────────────────────────────────────────────────────────────
// Dashboard
// ─────────────────────────────────────────────────────────────────────────────

export async function getEmployeeDashboard(employeeId: string) {
  try {
    const authorizedUser = await requireActionAccess("employee");
    if (employeeId !== authorizedUser.id) throw new Error("Forbidden");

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

    // Current week timesheet with days
    const currentTimesheet = await prisma.timesheetHeader.findFirst({
      where: {
        employeeId,
        weekStart: { gte: weekStart },
        weekEnd: { lte: weekEnd },
        isActive: true,
      },
      include: {
        days: {
          where: { isActive: true },
        },
      },
    });

    const loggedHours = currentTimesheet
      ? currentTimesheet.days.reduce(
          (sum, d) => sum + Number(d.loggedHours),
          0
        )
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

    // Use the same calendar-complete history as the timesheet page, including
    // unopened weeks. The current draft is displayed separately in This Week.
    const pendingTimesheets = countOverdueTimesheets(await loadTimesheetHistory(employeeId, now));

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
    const authorizedUser = await requireActionAccess("employee");
    if (employeeId !== authorizedUser.id) throw new Error("Forbidden");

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

    const ledProjects = await findActiveProjectsLedBy(employeeId);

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

    const approvalLabels = await loadApprovalLabels(employeeId,
      [...new Set([...memberships.map(m => m.project.id), ...ledProjects.map(p => p.id)])],
      [new Date()],
    );

    const ledProjectsMapped = ledProjects
      .filter((p) => !memberships.some((m) => m.project.id === p.id))
      .map((p) => ({
        id: p.id,
        projectCode: p.projectCode,
        name: p.name,
        description: p.description,
        clientName: p.client.name,
        reportingManagerName: approvalLabels.get(p.id) ?? "Unassigned",
        role: p.projectManagerId === employeeId ? "Project Manager" : "Delivery Manager",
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
        reportingManagerName: approvalLabels.get(m.project.id) ?? "Unassigned",
        role: m.project.projectManagerId === employeeId ? "Project Manager" : m.projectRole.name,
        allocationPercentage: allocationMap.get(m.project.id) || 0,
        status: m.project.status,
        startDate: m.project.startDate.toISOString(),
        endDate: m.project.endDate?.toISOString() || null,
      })),
      ...ledProjectsMapped,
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
    const authorizedUser = await requireActionAccess("employee");
    if (employeeId !== authorizedUser.id) throw new Error("Forbidden");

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
// Notifications
// ─────────────────────────────────────────────────────────────────────────────

export async function getEmployeeNotifications(employeeId: string) {
  try {
    const authorizedUser = await requireActionAccess("employee");
    if (employeeId !== authorizedUser.id) throw new Error("Forbidden");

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
    const authorizedUser = await requireActionAccess("employee");
    const ownedRecordId = notificationId;
    if (typeof ownedRecordId !== "string" || !ownedRecordId) throw new Error("Invalid record ID");
    const ownedRecord = await prisma.notification.findUnique({ where: { id: ownedRecordId }, select: { userId: true } });
    if (!ownedRecord || ownedRecord.userId !== authorizedUser.id) throw new Error("Forbidden");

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
    const authorizedUser = await requireActionAccess("employee");
    if (employeeId !== authorizedUser.id) throw new Error("Forbidden");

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


/**
 * Get or create a timesheet for the given week.
 * Auto-fills holidays and approved leaves.
 */
/** "YYYY-MM-DD" of a stored allocation date (saved as UTC midnight). */
function allocationDayKey(date: Date | null): string | null {
  return date ? date.toISOString().slice(0, 10) : null;
}

/** End-date rules for the projects this employee can log time on. */
async function loadProjectDayRules(employeeId: string): Promise<ProjectDayRules> {
  const [allocations, ledProjects, benchProject] = await Promise.all([
    prisma.employeeAllocation.findMany({
      where: { employeeId, isActive: true, allocationStatus: AllocationStatus.PROJECT, projectId: { not: null } },
      select: { projectId: true, endDate: true },
    }),
    findActiveProjectsLedBy(employeeId),
    prisma.project.findFirst({ where: { projectCode: "BENCH", isActive: true }, select: { id: true } }),
  ]);
  return buildProjectDayRules(
    allocations.map((a) => ({ projectId: a.projectId!, endDate: allocationDayKey(a.endDate) })),
    [...ledProjects.map((p) => p.id), ...(benchProject ? [benchProject.id] : [])]
  );
}

/**
 * An error message when any entry falls after the employee's allocation to
 * that project ended, otherwise null.
 */
async function describeEntriesAfterAllocationEnd(
  employeeId: string,
  entries: { projectId: string; dayKey: string; hours: number }[]
): Promise<string | null> {
  const rules = await loadProjectDayRules(employeeId);
  const late = entriesAfterAllocationEnd(rules, entries);
  if (late.length === 0) return null;
  const projects = await prisma.project.findMany({
    where: { id: { in: [...new Set(late.map((e) => e.projectId))] } },
    select: { id: true, projectCode: true },
  });
  const codeOf = new Map(projects.map((p) => [p.id, p.projectCode]));
  const byProject = new Map<string, string[]>();
  for (const e of late) byProject.set(e.projectId, [...(byProject.get(e.projectId) ?? []), e.dayKey]);
  return [...byProject.entries()]
    .map(([projectId, days]) =>
      `Your allocation to ${codeOf.get(projectId) ?? "this project"} ended on ${lastAllocatedDay(rules, projectId)}. Remove the hours logged on ${[...new Set(days)].sort().join(", ")}.`
    )
    .join(" ");
}

export async function getTimesheetForWeek(
  employeeId: string,
  weekStartStr?: string
) {
  try {
    const authorizedUser = await requireActionAccess("employee");
    if (employeeId !== authorizedUser.id) await requireActionAccess("approvals");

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

    // All leaves touching this week (for day calculation & timeline tracking)
    const weekLeaves = await prisma.leaveRequest.findMany({
      where: {
        employeeId,
        isActive: true,
        fromDate: { lte: weekEnd },
        toDate: { gte: weekStart },
      },
      include: {
        leaveType: true,
        approvedBy: true,
      },
    });

    // Active approved or pending leaves for grid matrix day blocking
    const approvedLeaves = weekLeaves.filter(
      (l) => l.status === LeaveStatus.APPROVED || l.status === LeaveStatus.PENDING
    );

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

    // Application go-live / start date check
    const timesheetStartDate = await getTimesheetStartDate();
    const timesheetStartDateStr = timesheetStartDate ? formatLocalDate(timesheetStartDate) : null;
    const aiSuggestionsEnabledSetting = await getSystemSetting("ENABLE_AI_TIMESHEET_SUGGESTIONS", "true");
    const aiSuggestionsEnabled = aiSuggestionsEnabledSetting !== "false";
    const copyPreviousWeekEnabledSetting = await getSystemSetting("ENABLE_TIMESHEET_COPY_PREVIOUS_WEEK", "true");
    const copyPreviousWeekEnabled = copyPreviousWeekEnabledSetting !== "false";
    const autoSaveEnabledSetting = await getSystemSetting("ENABLE_TIMESHEET_AUTOSAVE", "true");
    const autoSaveEnabled = autoSaveEnabledSetting !== "false";
    const autoSaveIntervalStr = await getSystemSetting("TIMESHEET_AUTOSAVE_INTERVAL_SECONDS", "15");
    const autoSaveIntervalSeconds = Math.max(3, parseInt(autoSaveIntervalStr || "15", 10) || 15);

    // Employee joining date and exit date check
    const joiningDate = employee.joiningDate ? new Date(employee.joiningDate) : null;
    const joiningDateStr = joiningDate ? formatLocalDate(joiningDate) : null;
    const exitDate = employee.exitDate ? new Date(employee.exitDate) : null;
    const exitDateStr = exitDate ? formatLocalDate(exitDate) : null;

    if (!header) {
      // Build 7 days (Mon-Sun) and compute prorated expected hours
      const initialDays = Array.from({ length: 7 }, (_, i) => {
        const date = new Date(weekStart);
        date.setDate(weekStart.getDate() + i);
        const dateStr = formatLocalDate(date);
        const dayName = date.toLocaleDateString("en-US", { weekday: "long" }).toLowerCase();
        const isWeekend = weekendDays.includes(dayName);
        const isHoliday = holidayMap.has(dateStr);
        const { leaveFraction, isRestDay } = coverageForDate(date, approvedLeaves);
        const isLeave = isRestDay || (leaveFraction > 0 && !isWeekend && !isHoliday);
        const isPreJoin = joiningDateStr ? dateStr < joiningDateStr : false;
        const isPostExit = exitDateStr ? dateStr > exitDateStr : false;
        const isBeforeAppStart = timesheetStartDateStr ? dateStr < timesheetStartDateStr : false;

        const isOutOfEmployment = isPreJoin || isPostExit || isBeforeAppStart;
        const { expectedHours, loggedHours } = calculateDayHours({
          isOutOfEmployment, isWeekend, isHoliday, isLeave, workingHoursPerDay, leaveFraction, isRestDay,
        });

        return {
          workDate: date,
          expectedHours,
          loggedHours,
          isHoliday: isHoliday,
          isLeave: isLeave,
          holidayName: holidayMap.get(dateStr) || null,
        };
      });

      const initialExpectedHours = initialDays.reduce(
        (sum, d) => sum + Number(d.expectedHours),
        0
      );

      // Create header + 7 days (Mon-Sun)
      header = await prisma.timesheetHeader.create({
        data: {
          employeeId,
          weekStart,
          weekEnd,
          expectedHours: initialExpectedHours,
          submittedHours: 0,
          status: TimesheetStatus.DRAFT,
          days: {
            create: initialDays,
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
      // policy, employee joining date, exit date, and application start date.
      for (const day of header.days) {
        const dateStr = formatLocalDate(day.workDate);
        const dayName = day.workDate
          .toLocaleDateString("en-US", { weekday: "long" })
          .toLowerCase();
        const isWeekend = weekendDays.includes(dayName);
        const isHoliday = holidayMap.has(dateStr);
        const { leaveFraction, isRestDay } = coverageForDate(day.workDate, approvedLeaves);
        const isLeave = isRestDay || (leaveFraction > 0 && !isWeekend && !isHoliday);
        const isPreJoin = joiningDateStr ? dateStr < joiningDateStr : false;
        const isPostExit = exitDateStr ? dateStr > exitDateStr : false;
        const isBeforeAppStart = timesheetStartDateStr ? dateStr < timesheetStartDateStr : false;
        const isOutOfEmployment = isPreJoin || isPostExit || isBeforeAppStart;
        const holidayName = isHoliday
          ? holidayMap.get(dateStr) || "Holiday"
          : null;

        // Canonical values derived from current policy & employment dates.
        // Holidays and approved leave are auto-filled so they count toward the
        // week (only if during active employment).
        const actualEntryHours = day.entries.reduce(
          (sum, e) => sum + Number(e.hours),
          0
        );
        const { expectedHours, loggedHours } = calculateDayHours({
          isOutOfEmployment, isWeekend, isHoliday, isLeave, workingHoursPerDay, leaveFraction, isRestDay,
          entryHours: actualEntryHours,
        });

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

    const allocatedProjectsRaw = allocations
      .filter((a) => a.allocationStatus === AllocationStatus.PROJECT && a.project)
      .map((a) => ({
        id: a.project!.id,
        name: a.project!.name,
        projectCode: a.project!.projectCode,
        projectManagerId: a.project!.projectManagerId,
        deliveryManagerId: a.project!.deliveryManagerId,
        deliveryManagerName: a.project!.deliveryManager?.displayName || null,
      }));

    // Leadership grants visibility independently of staffing allocations.
    const ledProjects = await findActiveProjectsLedBy(employeeId);

    for (const dp of ledProjects) {
      if (!allocatedProjectsRaw.some((p) => p.id === dp.id)) {
        allocatedProjectsRaw.push({
          id: dp.id,
          name: dp.name,
          projectCode: dp.projectCode,
          projectManagerId: dp.projectManagerId,
          deliveryManagerId: dp.deliveryManagerId,
          deliveryManagerName: dp.deliveryManager?.displayName || null,
        });
      }
    }

    // If the employee has an explicit BENCH allocation, include the Bench project
    if (isBench) {
      const benchProject = await prisma.project.findFirst({
        where: { projectCode: "BENCH", isActive: true },
        include: { deliveryManager: true },
      });

      if (benchProject && !allocatedProjectsRaw.some((p) => p.id === benchProject.id)) {
        allocatedProjectsRaw.push({
          id: benchProject.id,
          name: benchProject.name,
          projectCode: benchProject.projectCode,
          projectManagerId: benchProject.projectManagerId,
          deliveryManagerId: benchProject.deliveryManagerId,
          deliveryManagerName: null,
        });
      }
    }

    const approvalLabels = await loadApprovalLabels(employeeId,
      [...new Set(allocatedProjectsRaw.map(p => p.id))],
      header.days.map(day => day.workDate),
    );
    // Allocation end dates: block the days after an allocation ended, and
    // drop projects that ended before this week unless it already has entries.
    const dayRules = buildProjectDayRules(
      allocations
        .filter((a) => a.allocationStatus === AllocationStatus.PROJECT && a.projectId)
        .map((a) => ({ projectId: a.projectId!, endDate: allocationDayKey(a.endDate) })),
      allocatedProjectsRaw
        .filter((p) => ledProjects.some((led) => led.id === p.id) || p.projectCode === "BENCH")
        .map((p) => p.id)
    );
    const weekDayKeys = header.days.map((day) => ({ id: day.id, key: formatLocalDate(day.workDate) }));
    const projectsWithEntries = new Set(
      header.days.flatMap((day) => day.entries.map((entry) => entry.projectId))
    );
    const allocatedProjects = [...new Map(allocatedProjectsRaw
      .filter(p =>
        projectsWithEntries.has(p.id) ||
        weekDayKeys.some((day) => isProjectOpenOn(dayRules, p.id, day.key))
      )
      .map(p => [p.id, {
      id: p.id,
      name: p.name,
      projectCode: p.projectCode,
      deliveryManagerName: approvalLabels.get(p.id) ?? "Unassigned",
      allocationEndDate: lastAllocatedDay(dayRules, p.id),
      closedDayIds: weekDayKeys
        .filter((day) => !isProjectOpenOn(dayRules, p.id, day.key))
        .map((day) => day.id),
    }])).values()];

    // Get active reusable tasks assigned to the allocated projects
    const projectActivities = await prisma.projectActivity.findMany({
      where: {
        projectId: { in: allocatedProjects.map((p) => p.id) },
        isActive: true,
        OR: [{ taskId: null }, { task: { isActive: true } }],
      },
      include: { task: { select: { billingType: true } } },
      orderBy: { name: "asc" },
    });

    // Calculate totals
    const totalLoggedHours = header.days.reduce(
      (sum, d) => sum + Number(d.loggedHours),
      0
    );

    const isOverdue =
      header.status === TimesheetStatus.DRAFT &&
      new Date(header.weekEnd) < new Date() &&
      (!timesheetStartDate || new Date(header.weekEnd) >= timesheetStartDate);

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

    // Fetch approval records and comments for this timesheet header
    // We look up header-level and entry-level approvals for this timesheet
    const approvals = await prisma.timesheetApproval.findMany({
      where: {
        OR: [
          { timesheetHeaderId: header.id },
          { entry: { day: { timesheetId: header.id } } },
        ],
        isActive: true,
      },
      include: {
        approver: {
          select: {
            id: true,
            displayName: true,
            email: true,
            employeeCode: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    const comments = await prisma.timesheetComment.findMany({
      where: {
        OR: [
          { timesheetHeaderId: header.id },
          { entry: { day: { timesheetId: header.id } } },
        ],
        isActive: true,
      },
      include: {
        createdBy: {
          select: {
            id: true,
            displayName: true,
            email: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    // Build designated approvers list (Deduplicated by Approver ID)
    const designatedApproversMap = new Map<
      string,
      {
        id: string;
        name: string;
        role: string;
        email?: string | null;
        status?: string;
        comments?: string | null;
        decidedAt?: string | null;
      }
    >();

    if (approvals.length > 0) {
      approvals.forEach((appr) => {
        const existing = designatedApproversMap.get(appr.approver.id);
        if (!existing) {
          designatedApproversMap.set(appr.approver.id, {
            id: appr.approver.id,
            name: appr.approver.displayName,
            role: "Approver",
            email: appr.approver.email,
            status: appr.status,
            comments: appr.comments,
            decidedAt: appr.approvedAt?.toISOString() || null,
          });
        } else if (existing.status !== "APPROVED" && appr.status === "APPROVED") {
          // Prioritize showing APPROVED if any of the entries/header are approved
          existing.status = appr.status;
          existing.comments = appr.comments;
          existing.decidedAt = appr.approvedAt?.toISOString() || existing.decidedAt;
        }
      });
    } else {
      // Preview mode for draft:
      allocatedProjects.forEach((proj) => {
        if (proj.deliveryManagerName) {
          const key = proj.deliveryManagerName;
          if (!designatedApproversMap.has(key)) {
            designatedApproversMap.set(key, {
              id: proj.id,
              name: proj.deliveryManagerName,
              role: `Workflow approvers (${proj.projectCode})`,
            });
          }
        }
      });

    }

    const designatedApprovers = Array.from(designatedApproversMap.values());

    // Build unified chronological activity timeline (Deduplicated)
    interface TimelineEvent {
      id: string;
      type:
        | "CREATED"
        | "SUBMITTED"
        | "APPROVED"
        | "REJECTED"
        | "RETURNED"
        | "COMMENT"
        | "LEAVE"
        | "LEAVE_APPROVED"
        | "LEAVE_CANCELLED"
        | "LEAVE_REJECTED";
      title: string;
      actor: string;
      timestamp: string;
      notes?: string | null;
    }

    const timeline: TimelineEvent[] = [];
    const timelineKeySet = new Set<string>();

    // 1. Timesheet creation event
    timeline.push({
      id: `created-${header.id}`,
      type: "CREATED",
      title: "Timesheet Period Initialized",
      actor: employee.displayName,
      timestamp: header.createdAt.toISOString(),
      notes: `Week: ${header.weekStart.toLocaleDateString("en-US", { month: "short", day: "numeric" })} - ${header.weekEnd.toLocaleDateString("en-US", { month: "short", day: "numeric" })}`,
    });

    // 2. Timesheet submission event
    if (header.submittedAt) {
      timeline.push({
        id: `submitted-${header.id}`,
        type: "SUBMITTED",
        title: "Submitted for Approval",
        actor: employee.displayName,
        timestamp: header.submittedAt.toISOString(),
        notes: `Total ${header.submittedHours} hours submitted.`,
      });
    }

    // 3. Approvals / Rejections / Decisions (Deduplicate multiple entry approvals done by same approver at same time)
    approvals.forEach((appr) => {
      const timeStr = (appr.approvedAt || appr.updatedAt).toISOString().substring(0, 16); // Deduplicate within same minute
      const key = `${appr.approverId}-${appr.status}-${timeStr}`;
      
      if (!timelineKeySet.has(key)) {
        timelineKeySet.add(key);
        if (appr.status === "APPROVED") {
          timeline.push({
            id: `appr-${appr.id}`,
            type: "APPROVED",
            title: "Timesheet Approved",
            actor: appr.approver.displayName,
            timestamp: appr.approvedAt ? appr.approvedAt.toISOString() : appr.updatedAt.toISOString(),
            notes: appr.comments || "Approved without remarks",
          });
        } else if (appr.status === "REJECTED") {
          timeline.push({
            id: `rej-${appr.id}`,
            type: "REJECTED",
            title: "Timesheet Rejected",
            actor: appr.approver.displayName,
            timestamp: appr.updatedAt.toISOString(),
            notes: appr.comments || "Rejected by manager",
          });
        }
      }
    });

    // 4. Leave Activities (Requested, Approved, Cancelled, Rejected for this week)
    weekLeaves.forEach((leave) => {
      const fromStr = leave.fromDate.toLocaleDateString("en-US", { month: "short", day: "numeric" });
      const toStr = leave.toDate.toLocaleDateString("en-US", { month: "short", day: "numeric" });
      const dateRange = fromStr === toStr ? fromStr : `${fromStr} – ${toStr}`;
      const leaveTypeTitle = leaveDescription(leave.leaveType?.name || "Leave", leave.leaveType?.code || "", Number(leave.totalDays));

      // Leave Requested Event
      timeline.push({
        id: `leave-req-${leave.id}`,
        type: "LEAVE",
        title: `${leaveTypeTitle} Applied (${Number(leave.totalDays)} day${Number(leave.totalDays) > 1 ? "s" : ""})`,
        actor: employee.displayName,
        timestamp: leave.createdAt.toISOString(),
        notes: `Dates: ${dateRange}${leave.reason ? ` · Reason: ${leave.reason}` : ""}`,
      });

      // Leave Approved Event (if approved)
      if (leave.status === LeaveStatus.APPROVED && leave.approvedBy) {
        timeline.push({
          id: `leave-appr-${leave.id}`,
          type: "LEAVE_APPROVED",
          title: `${leaveTypeTitle} Approved`,
          actor: leave.approvedBy.displayName,
          timestamp: leave.updatedAt.toISOString(),
          notes: `Covered ${Number(leave.totalDays) * workingHoursPerDay}h for ${dateRange}`,
        });
      }

      // Leave Cancelled Event (if cancelled by user)
      if (leave.status === LeaveStatus.CANCELLED) {
        timeline.push({
          id: `leave-canc-${leave.id}`,
          type: "LEAVE_CANCELLED",
          title: `${leaveTypeTitle} Cancelled`,
          actor: employee.displayName,
          timestamp: leave.updatedAt.toISOString(),
          notes: `Leave request for ${dateRange} was cancelled.`,
        });
      }

      // Leave Rejected Event (if rejected by manager)
      if (leave.status === LeaveStatus.REJECTED) {
        timeline.push({
          id: `leave-rej-${leave.id}`,
          type: "LEAVE_REJECTED",
          title: `${leaveTypeTitle} Rejected`,
          actor: leave.approvedBy?.displayName || "Manager",
          timestamp: leave.updatedAt.toISOString(),
          notes: `Leave request for ${dateRange} was rejected.`,
        });
      }
    });

    // 5. Comments
    comments.forEach((cmt) => {
      const key = `cmt-${cmt.id}`;
      if (!timelineKeySet.has(key)) {
        timelineKeySet.add(key);
        timeline.push({
          id: `cmt-${cmt.id}`,
          type: "COMMENT",
          title: "Comment Added",
          actor: cmt.createdBy.displayName,
          timestamp: cmt.createdAt.toISOString(),
          notes: cmt.comment,
        });
      }
    });

    // Sort timeline newest first or chronological
    timeline.sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
    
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
          submittedAt: header.submittedAt?.toISOString() || null,
        },
        designatedApprovers,
        timeline,
        days: header.days.map((d) => {
          const dateStr = formatLocalDate(d.workDate);
          const isPreJoin = joiningDateStr ? dateStr < joiningDateStr : false;
          const isPostExit = exitDateStr ? dateStr > exitDateStr : false;
          const isBeforeAppStart = timesheetStartDateStr ? dateStr < timesheetStartDateStr : false;
          return {
            id: d.id,
            workDate: d.workDate.toISOString(),
            expectedHours: Number(d.expectedHours),
            loggedHours: Number(d.loggedHours),
            isHoliday: d.isHoliday,
            isLeave: d.isLeave,
            isRestDay: coverageForDate(d.workDate, approvedLeaves).isRestDay,
            leaveHours: calculateDayHours({ isOutOfEmployment: isPreJoin || isPostExit || isBeforeAppStart, isWeekend: weekendDays.includes(d.workDate.toLocaleDateString("en-US", { weekday: "long" }).toLowerCase()), isHoliday: d.isHoliday, isLeave: d.isLeave, workingHoursPerDay, ...coverageForDate(d.workDate, approvedLeaves) }).leaveHours,
            holidayName: d.holidayName,
            isPreJoin,
            isPostExit,
            isBeforeAppStart,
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
          };
        }),
        allocatedProjects,
        projectActivities: projectActivities.map((pa) => ({
          id: pa.id,
          projectId: pa.projectId,
          name: pa.name,
          billingType: pa.task?.billingType ?? "BILLABLE",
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
        joiningDate: employee.joiningDate ? employee.joiningDate.toISOString() : null,
        exitDate: employee.exitDate ? employee.exitDate.toISOString() : null,
        timesheetStartDate: timesheetStartDate ? timesheetStartDate.toISOString() : null,
        aiSuggestionsEnabled,
        copyPreviousWeekEnabled,
        autoSaveEnabled,
        autoSaveIntervalSeconds,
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
    const authorizedUser = await requireActionAccess("employee");
    const ownedRecordId = (formData as { timesheetHeaderId?: string } | null)?.timesheetHeaderId;
    if (typeof ownedRecordId !== "string" || !ownedRecordId) throw new Error("Invalid record ID");
    const ownedRecord = await prisma.timesheetHeader.findUnique({ where: { id: ownedRecordId }, select: { employeeId: true } });
    if (!ownedRecord || ownedRecord.employeeId !== authorizedUser.id) throw new Error("Forbidden");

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

    const timesheetStartDate = await getTimesheetStartDate();
    if (timesheetStartDate && new Date(header.weekEnd) < timesheetStartDate) {
      return {
        success: false,
        error: "Timesheets cannot be modified for weeks prior to the application start date.",
      };
    }

    // Delete existing entries across all days of this timesheet
    const allDays = await prisma.timesheetDay.findMany({
      where: { timesheetId: timesheetHeaderId, isActive: true },
    });
    const calendar = await readLeaveCalendar(header.employeeId);
    const activeLeaves = await readActiveLeave(header.employeeId, header.weekStart, header.weekEnd);
    const allDayIds = allDays.map((d) => d.id);
    if (entries.some((entry) => !allDayIds.includes(entry.dayId))) return { success: false, error: "An entry does not belong to this timesheet." };
    const dayKeyById = new Map(allDays.map((day) => [day.id, formatLocalDate(day.workDate)]));
    const endedError = await describeEntriesAfterAllocationEnd(
      header.employeeId,
      entries.map((entry) => ({ projectId: entry.projectId, dayKey: dayKeyById.get(entry.dayId)!, hours: entry.hours }))
    );
    if (endedError) return { success: false, error: endedError };
    const calculatedDays = new Map(allDays.map((day) => {
      const key = formatLocalDate(day.workDate);
      const coverage = coverageForDate(day.workDate, activeLeaves);
      const isWeekend = calendar.weekendDays.includes(day.workDate.toLocaleDateString("en-US", { weekday: "long" }).toLowerCase());
      const entryHours = entries.filter((entry) => entry.dayId === day.id).reduce((sum, entry) => sum + entry.hours, 0);
      const isOutOfEmployment = key < calendar.joiningDate || !!(calendar.exitDate && key > calendar.exitDate) || !!(timesheetStartDate && key < formatLocalDate(timesheetStartDate));
      const calculated = calculateDayHours({ ...coverage, isOutOfEmployment, isWeekend, isHoliday: calendar.holidays.includes(key), isLeave: coverage.leaveFraction > 0, workingHoursPerDay: calendar.workingHoursPerDay, entryHours });
      return [day.id, { ...calculated, entryHours, limit: calculated.workCapacity }];
    }));
    if ([...calculatedDays.values()].some((day) => day.entryHours > day.limit)) return { success: false, error: "Logged work exceeds the hours available after time off. A half day allows half your normal daily work hours." };

    await prisma.$transaction(async (tx) => {
      await validateTaskAssignments(tx, entries);
      await tx.timesheetEntry.deleteMany({
        where: {
          dayId: { in: allDayIds },
        },
      });
  
      // Create new entries (only where hours > 0)
      const validEntries = entries.filter((e) => e.hours > 0);
      if (validEntries.length > 0) {
        await tx.timesheetEntry.createMany({
          data: validEntries.map((e) => ({
            dayId: e.dayId,
            projectId: e.projectId,
            projectActivityId: e.projectActivityId,
            billingType: e.billingType,
            hours: e.hours,
            description: e.description || "—",
            workLocationId: e.workLocationId,
            shiftId: e.shiftId,
            categoryId: e.categoryId,
            approvalStatus: ApprovalStatus.PENDING,
            workItemId: e.workItemId || null,
          })),
        });
      }
  
      // Keep time-off credits separate from project work and include both in logged hours.
      let totalSubmitted = 0;
      let totalExpected = 0;
      for (const day of allDays) {
        const calculated = calculatedDays.get(day.id)!;
        totalSubmitted += calculated.loggedHours;
        totalExpected += calculated.expectedHours;
        await tx.timesheetDay.update({ where: { id: day.id }, data: { loggedHours: calculated.loggedHours, expectedHours: calculated.expectedHours } });
      }
      await tx.timesheetHeader.update({ where: { id: timesheetHeaderId }, data: { submittedHours: totalSubmitted, expectedHours: totalExpected } });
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
    const authorizedUser = await requireActionAccess("employee");
    const ownedRecordId = timesheetHeaderId;
    if (typeof ownedRecordId !== "string" || !ownedRecordId) throw new Error("Invalid record ID");
    const ownedRecord = await prisma.timesheetHeader.findUnique({ where: { id: ownedRecordId }, select: { employeeId: true } });
    if (!ownedRecord || ownedRecord.employeeId !== authorizedUser.id) throw new Error("Forbidden");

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

    const timesheetStartDate = await getTimesheetStartDate();
    if (timesheetStartDate && new Date(header.weekEnd) < timesheetStartDate) {
      return {
        success: false,
        error: "Timesheets cannot be submitted for weeks prior to the application start date.",
      };
    }

    const calendar = await readLeaveCalendar(header.employeeId);
    const activeLeaves = await readActiveLeave(header.employeeId, header.weekStart, header.weekEnd);
    let totalLogged = 0;
    for (const day of header.days) {
      const key = formatLocalDate(day.workDate);
      const coverage = coverageForDate(day.workDate, activeLeaves);
      const workHours = day.entries.reduce((sum, entry) => sum + Number(entry.hours), 0);
      const outside = key < calendar.joiningDate || !!(calendar.exitDate && key > calendar.exitDate) || !!(timesheetStartDate && key < formatLocalDate(timesheetStartDate));
      const calculated = calculateDayHours({ ...coverage, isOutOfEmployment: outside, isWeekend: calendar.weekendDays.includes(day.workDate.toLocaleDateString("en-US", { weekday: "long" }).toLowerCase()), isHoliday: calendar.holidays.includes(key), isLeave: coverage.leaveFraction > 0, workingHoursPerDay: calendar.workingHoursPerDay, entryHours: workHours });
      const available = calculated.workCapacity;
      if (workHours > available || workHours < calculated.expectedHours) return { success: false, error: `${key}: log ${calculated.expectedHours}–${available} work hours after accounting for time off.` };
      totalLogged += calculated.loggedHours;
    }

    const endedError = await describeEntriesAfterAllocationEnd(
      header.employeeId,
      header.days.flatMap((day) =>
        day.entries.map((entry) => ({ projectId: entry.projectId, dayKey: formatLocalDate(day.workDate), hours: Number(entry.hours) }))
      )
    );
    if (endedError) return { success: false, error: endedError };

    const allEntries = header.days.flatMap(day => day.entries);
    await validateTaskAssignments(prisma, allEntries.map(entry => ({ ...entry, hours: Number(entry.hours) })));
    await prisma.$transaction(async tx => {
      await createSubmissionApprovals(tx, header.id);
      await tx.timesheetHeader.update({ where: { id: header.id }, data: { status: TimesheetStatus.SUBMITTED, submittedAt: new Date(), submittedHours: totalLogged } });
    }, { maxWait: 10_000, timeout: 30_000 }); // headroom for a high-latency database

    revalidatePath("/dashboard/employee/timesheets");
    return { success: true };
  } catch (error) {
    console.error("submitTimesheet error:", error);
    return { success: false, error: error instanceof Error ? error.message : "Failed to submit timesheet" };
  }
}

/**
 * Get past timesheet history for the employee.
 */
export async function getTimesheetHistory(employeeId: string) {
  try {
    const authorizedUser = await requireActionAccess("employee");
    if (employeeId !== authorizedUser.id) throw new Error("Forbidden");

    return { success: true, data: await loadTimesheetHistory(employeeId) };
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
    await requireActionAccess("employee");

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
    const aiSuggestionsEnabledSetting = await getSystemSetting("ENABLE_AI_TIMESHEET_SUGGESTIONS", "true");
    if (aiSuggestionsEnabledSetting === "false") {
      return {
        success: false,
        error: "AI timesheet suggestions have been disabled by the administrator.",
      };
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
    // activities. Requires explicit PROJECT or BENCH allocation.
    const allocations = await prisma.employeeAllocation.findMany({
      where: {
        employeeId: header.employeeId,
        isActive: true,
      },
      include: { project: true },
    });

    let suggestableProjects = allocations
      .filter((a) => a.allocationStatus === AllocationStatus.PROJECT && a.project)
      .map((a) => ({
        projectId: a.project!.id,
        projectName: a.project!.name,
        weight: Number(a.allocationPercentage) || 0,
      }));

    const isBenchAllocated = allocations.some(
      (a) => a.allocationStatus === AllocationStatus.BENCH || a.project?.projectCode === "BENCH"
    );

    if (isBenchAllocated && !suggestableProjects.some((p) => p.projectName.toLowerCase() === "bench")) {
      const benchProject = await prisma.project.findFirst({
        where: { projectCode: "BENCH", isActive: true },
      });
      if (benchProject) {
        suggestableProjects.push({
          projectId: benchProject.id,
          projectName: benchProject.name,
          weight: 100,
        });
      }
    }

    if (suggestableProjects.length === 0) {
      return {
        success: false,
        error: "No active project or bench allocation found to base suggestions on. Please request a project allocation from your manager.",
      };
    }

    const projectIds = suggestableProjects.map((p) => p.projectId);
    const activities = await prisma.projectActivity.findMany({
      where: { projectId: { in: projectIds }, isActive: true, OR: [{ taskId: null }, { task: { isActive: true } }] },
      include: { task: { select: { billingType: true } } },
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



    const joiningDate = header.employee.joiningDate ? new Date(header.employee.joiningDate) : null;
    const joiningDateStr = joiningDate ? formatLocalDate(joiningDate) : null;
    const exitDate = header.employee.exitDate ? new Date(header.employee.exitDate) : null;
    const exitDateStr = exitDate ? formatLocalDate(exitDate) : null;

    // Build draft entries for each EMPTY working day (skip weekends, holidays,
    // approved leave, pre-joining days, post-exit days, and any day the employee already filled).
    const suggestions: { dayId: string; entries: SuggestedTimesheetEntry[] }[] =
      [];
    const slots: DescriptionSlot[] = [];

    const suggestionDayRules = await loadProjectDayRules(header.employeeId);
    for (const day of header.days) {
      const weekday = day.workDate
        .toLocaleDateString("en-US", { weekday: "long" })
        .toLowerCase();
      const isWeekend = weekendDays.includes(weekday);
      const dateStr = formatLocalDate(day.workDate);
      // Only suggest projects whose allocation has not ended on this day.
      const openProjects = projectsWithActivity.filter((project) =>
        isProjectOpenOn(suggestionDayRules, project.projectId, dateStr)
      );
      const isPreJoin = joiningDateStr ? dateStr < joiningDateStr : false;
      const isPostExit = exitDateStr ? dateStr > exitDateStr : false;

      if (
        isPreJoin ||
        isPostExit ||
        isWeekend ||
        day.isHoliday ||
        (day.isLeave && Number(day.expectedHours) === 0) ||
        day.entries.length > 0 ||
        openProjects.length === 0
      ) {
        continue;
      }

      const availableDailyHours = distributeDailyHours(Number(day.expectedHours), openProjects.map((project) => project.weight));
      const entries: SuggestedTimesheetEntry[] = [];
      openProjects.forEach((project, idx) => {
        const hours = availableDailyHours[idx];
        if (hours <= 0) return;
        const activity = project.defaultActivity!;
        const slotId = `${day.id}#${project.projectId}`;

        entries.push({
          projectId: project.projectId,
          projectActivityId: activity.id,
          billingType: activities.find((item) => item.id === activity.id)?.task?.billingType ?? "BILLABLE",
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
          billingType: activities.find((item) => item.id === activity.id)?.task?.billingType ?? "BILLABLE",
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

/**
 * Copy previous week's project allocations, activities, and optionally hours/notes.
 */
export async function copyPreviousWeekTimesheet(formData: unknown) {
  try {
    await requireActionAccess("employee");

    const parsed = CopyPreviousWeekSchema.safeParse(formData);
    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.issues.map((i) => i.message).join(", "),
      };
    }

    const { timesheetHeaderId, mode } = parsed.data;

    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return { success: false, error: "Not authenticated" };
    }

    // Check admin feature toggle
    const copyPreviousWeekEnabledSetting = await getSystemSetting(
      "ENABLE_TIMESHEET_COPY_PREVIOUS_WEEK",
      "true"
    );
    if (copyPreviousWeekEnabledSetting === "false") {
      return {
        success: false,
        error: "Timesheet copying feature is currently disabled by administrator.",
      };
    }

    const currentHeader = await prisma.timesheetHeader.findUnique({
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

    if (!currentHeader) {
      return { success: false, error: "Current timesheet not found" };
    }

    if (currentHeader.employeeId !== currentUser.id) {
      return { success: false, error: "Not authorized for this timesheet" };
    }

    if (!isEditableTimesheetStatus(currentHeader.status)) {
      return {
        success: false,
        error: "Previous week can only be copied into editable timesheets",
      };
    }

    // Compute previous week boundary (current weekStart - 7 days)
    const prevWeekStart = new Date(currentHeader.weekStart);
    prevWeekStart.setDate(prevWeekStart.getDate() - 7);

    // Look for previous week's timesheet
    const previousHeader = await prisma.timesheetHeader.findFirst({
      where: {
        employeeId: currentHeader.employeeId,
        weekStart: prevWeekStart,
        isActive: true,
      },
      include: {
        days: {
          where: { isActive: true },
          orderBy: { workDate: "asc" },
          include: {
            entries: {
              where: { isActive: true },
              include: {
                project: true,
                projectActivity: true,
                workLocation: true,
                shift: true,
                category: true,
              },
            },
          },
        },
      },
    });

    if (!previousHeader) {
      return {
        success: false,
        error: "No timesheet found for the previous week.",
      };
    }

    // Check currently active project allocations for employee
    const activeAllocations = await prisma.employeeAllocation.findMany({
      where: {
        employeeId: currentHeader.employeeId,
        isActive: true,
      },
      include: { project: true },
    });

    const isBench = activeAllocations.some(
      (a) => a.allocationStatus === AllocationStatus.BENCH
    );

    const allowedProjectIds = new Set<string>();
    activeAllocations.forEach((a) => {
      if (a.projectId) allowedProjectIds.add(a.projectId);
    });

    // Also include BENCH project if bench employee
    if (isBench) {
      const benchProj = await prisma.project.findFirst({
        where: { projectCode: "BENCH", isActive: true },
        select: { id: true },
      });
      if (benchProj) allowedProjectIds.add(benchProj.id);
    }

    // Do not copy projects whose allocation ended before this week, nor hours
    // onto days after an allocation ended.
    const dayRules = await loadProjectDayRules(currentHeader.employeeId);
    const currentDayKeys = currentHeader.days.map((day) => formatLocalDate(day.workDate));
    for (const projectId of [...allowedProjectIds]) {
      if (!currentDayKeys.some((key) => isProjectOpenOn(dayRules, projectId, key))) {
        allowedProjectIds.delete(projectId);
      }
    }

    // Fetch active lookups for defaults
    const [locations, shifts, categories] = await Promise.all([
      prisma.locationOption.findMany({ where: { isActive: true } }),
      prisma.shiftOption.findMany({ where: { isActive: true } }),
      prisma.categoryOption.findMany({ where: { isActive: true } }),
    ]);

    const defaultLocId =
      locations.find((l) => l.code === "OFFSHORE")?.id || locations[0]?.id || "";
    const defaultShiftId =
      shifts.find((s) => s.code === "DAY")?.id || shifts[0]?.id || "";
    const defaultCatId =
      categories.find((c) => c.code === (isBench ? "BENCH" : "PROJECT_DELIVERY"))
        ?.id || categories[0]?.id || "";

    // Assemble unique rows from previous week
    interface CopiedRow {
      rowId: string;
      projectId: string;
      projectActivityId: string;
      billingType: "BILLABLE" | "NON_BILLABLE";
      workLocationId: string;
      shiftId: string;
      categoryId: string;
      dayHours: number[];
      dayNotes: string[];
    }

    const rowMap = new Map<string, CopiedRow>();
    let totalEntriesFound = 0;

    previousHeader.days.forEach((prevDay, dayIndex) => {
      prevDay.entries.forEach((entry) => {
        totalEntriesFound++;
        // If project is no longer allocated, skip
        if (entry.projectId && !allowedProjectIds.has(entry.projectId)) {
          return;
        }

        const key = `${entry.projectId || "none"}|${entry.projectActivityId || "none"}|${entry.billingType || "BILLABLE"}`;
        if (!rowMap.has(key)) {
          rowMap.set(key, {
            rowId: `row-${Math.random().toString(36).substring(2, 9)}`,
            projectId: entry.projectId || "",
            projectActivityId: entry.projectActivityId || "",
            billingType: entry.billingType as "BILLABLE" | "NON_BILLABLE",
            workLocationId: entry.workLocationId || defaultLocId,
            shiftId: entry.shiftId || defaultShiftId,
            categoryId: entry.categoryId || defaultCatId,
            dayHours: [0, 0, 0, 0, 0, 0, 0],
            dayNotes: ["", "", "", "", "", "", ""],
          });
        }

        const row = rowMap.get(key)!;
        if (mode === "STRUCTURE_AND_HOURS") {
          // Check if current day in current week is a holiday or leave or out of employment
          const currentDay = currentHeader.days[dayIndex];
          const isBlocked =
            !currentDay ||
            currentDay.isHoliday ||
            (currentDay.isLeave && Number(currentDay.expectedHours) === 0) ||
            (!!entry.projectId &&
              !isProjectOpenOn(dayRules, entry.projectId, formatLocalDate(currentDay.workDate)));

          if (!isBlocked) {
            row.dayHours[dayIndex] = Math.min(Number(entry.hours) || 0, Number(currentDay.expectedHours));
            row.dayNotes[dayIndex] = entry.description || "";
          }
        }
      });
    });

    const rows = Array.from(rowMap.values());

    if (rows.length === 0) {
      return {
        success: false,
        error:
          totalEntriesFound === 0
            ? "Previous week has no entries recorded."
            : "Previous week entries belong to projects that are no longer assigned to you.",
      };
    }

    // Audit log
    await prisma.auditLog.create({
      data: {
        userId: currentUser.id,
        entity: "TimesheetHeader",
        entityId: currentHeader.id,
        action: "COPY_PREVIOUS_WEEK",
        newValue: {
          previousTimesheetId: previousHeader.id,
          copiedRowsCount: rows.length,
          mode,
        },
      },
    });

    return {
      success: true,
      data: {
        rows,
        copiedRowsCount: rows.length,
        previousWeekRange: `${previousHeader.weekStart.toLocaleDateString("en-US", { month: "short", day: "numeric" })} - ${previousHeader.weekEnd.toLocaleDateString("en-US", { month: "short", day: "numeric" })}`,
      },
    };
  } catch (error) {
    console.error("copyPreviousWeekTimesheet error:", error);
    return { success: false, error: "Failed to copy previous week timesheet" };
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Leave
// ─────────────────────────────────────────────────────────────────────────────

export async function getLeaveTypes(countryId: string) {
  try {
    await requireActionAccess("employee");

    const types = await prisma.leaveType.findMany({
      where: { countryId, isActive: true, NOT: { code: { startsWith: WEEK_OFF_CODE_PREFIX } } },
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
    const authorizedUser = await requireActionAccess("employee");
    if (employeeId !== authorizedUser.id) throw new Error("Forbidden");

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
        requestType: isWeekOff(l.leaveType.code) ? "WEEK_OFF" : "TIME_OFF",
        duration: Number(l.totalDays) === 0.5 ? "HALF_DAY" : "FULL_DAY",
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
    const authorizedUser = await requireActionAccess("employee");
    if ((formData as { employeeId?: string } | null)?.employeeId !== authorizedUser.id) throw new Error("Forbidden");

    const input = z.object({
      employeeId: z.string(), leaveTypeId: z.string().default(""),
      requestType: z.enum(["TIME_OFF", "WEEK_OFF"]).default("TIME_OFF"),
      duration: z.enum(["FULL_DAY", "HALF_DAY"]).default("FULL_DAY"),
      fromDate: z.string(), toDate: z.string(), reason: z.string().default(""),
    }).safeParse(formData);
    if (!input.success) return { success: false, error: "Please complete the required time-off fields." };
    const result = await bookTimeOff(authorizedUser.id, input.data);
    if (result.success) {
      revalidatePath("/dashboard/employee/leave");
      revalidatePath("/dashboard/employee/timesheets");
      revalidatePath("/dashboard/employee");
      revalidatePath("/dashboard/approvals");
      revalidatePath("/dashboard/finance/leave-approvals");
    }
    return result;
  } catch (error) {
    console.error("applyLeave error:", error);
    return { success: false, error: "Failed to apply for leave" };
  }
}

export async function cancelLeave(leaveRequestId: string) {
  try {
    const authorizedUser = await requireActionAccess("employee");
    const ownedRecordId = leaveRequestId;
    if (typeof ownedRecordId !== "string" || !ownedRecordId) throw new Error("Invalid record ID");
    const ownedRecord = await prisma.leaveRequest.findUnique({ where: { id: ownedRecordId }, select: { employeeId: true } });
    if (!ownedRecord || ownedRecord.employeeId !== authorizedUser.id) throw new Error("Forbidden");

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
    revalidatePath("/dashboard/employee/timesheets");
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
    const authorizedUser = await requireActionAccess("employee");
    if (employeeId !== authorizedUser.id) throw new Error("Forbidden");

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
    const authorizedUser = await requireActionAccess("employee");
    if ((formData as { employeeId?: string } | null)?.employeeId !== authorizedUser.id) throw new Error("Forbidden");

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
    await requireActionAccess("employee");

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
