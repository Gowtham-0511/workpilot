import React from "react";
import { cn } from "@/lib/utils";
import { getCurrentUser } from "@/lib/auth";
import { getTimesheetForWeek, getTimesheetHistory, getLeaveTypes } from "@/actions/employee";
import WeeklyTimesheetClient from "@/components/WeeklyTimesheetClient";
import TimesheetErrorBoundary from "@/components/TimesheetErrorBoundary";
import { Clock, AlertCircle } from "lucide-react";

function historyStatusStyle(status: string) {
  switch (status) {
    case "SUBMITTED":
    case "PARTIALLY_APPROVED":
      return "bg-primary/12 text-primary";
    case "APPROVED":
      return "bg-success/12 text-success";
    case "REJECTED":
    case "OVERDUE":
      return "bg-destructive/12 text-destructive";
    case "RETURNED":
      return "bg-warning/15 text-warning";
    default:
      return "bg-muted text-muted-foreground";
  }
}

export default async function EmployeeTimesheetsPage() {
  const user = await getCurrentUser();
  if (!user) return null;

  let result: Awaited<ReturnType<typeof getTimesheetForWeek>>;
  let history: {
    id: string;
    weekStart: string;
    weekEnd: string;
    expectedHours: number;
    submittedHours: number;
    coveredHours: number;
    status: string;
    submittedAt?: string | null;
  }[] = [];
  let leaveTypes: {
    id: string;
    code: string;
    name: string;
    isPaid: boolean;
  }[] = [];

  try {
    const [weekRes, historyResult, leaveTypesResult] = await Promise.all([
      getTimesheetForWeek(user.id),
      getTimesheetHistory(user.id),
      getLeaveTypes(user.countryId),
    ]);
    result = weekRes;
    history = historyResult.success && historyResult.data ? historyResult.data : [];
    leaveTypes = leaveTypesResult.success && leaveTypesResult.data ? leaveTypesResult.data : [];
  } catch (error) {
    console.error("EmployeeTimesheetsPage load error:", error);
    result = { success: false, error: "We couldn't load your timesheet. Please try again." };
  }

  return (
    <div className="space-y-7">
      {/* Header */}
      <header className="wp-rise" style={{ animationDelay: "40ms" }}>
        <p className="flex items-center gap-2 font-clock text-[0.62rem] font-medium uppercase tracking-[0.2em] text-muted-foreground">
          <span className="wp-live-dot size-1.5 rounded-full bg-primary shadow-[0_0_8px_1px] shadow-primary/60" />
          Time &amp; Activity
        </p>
        <h1 className="mt-2 flex items-center gap-3 font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          <span className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-inset ring-primary/15">
            <Clock className="size-5" />
          </span>
          Weekly Timesheet
        </h1>
        <p className="mt-1.5 text-sm text-muted-foreground">
          Log your hours day by day, then submit the week for approval.
        </p>
      </header>

      {!result.success || !result.data ? (
        <div className="wp-rise flex items-center gap-3 rounded-2xl border border-destructive/30 bg-destructive/5 p-6 text-sm text-destructive">
          <AlertCircle className="size-5 shrink-0" />
          {result.error || "We couldn't load your timesheet. Please try again."}
        </div>
      ) : (
        <TimesheetErrorBoundary employeeId={user.id}>
          <WeeklyTimesheetClient
            initialHeader={result.data.header}
            initialDays={result.data.days}
            initialApprovers={result.data.designatedApprovers || []}
            initialTimeline={result.data.timeline || []}
            history={history}
            allocatedProjects={result.data.allocatedProjects}
            projectActivities={result.data.projectActivities}
            isBench={result.data.isBench}
            weeklyHours={result.data.weeklyHours}
            workingHoursPerDay={result.data.workingHoursPerDay}
            allowOvertime={result.data.allowOvertime ?? false}
            weekendDays={result.data.weekendDays}
            employeeId={user.id}
            leaveTypes={leaveTypes}
            shiftOptions={result.data.shiftOptions || []}
            locationOptions={result.data.locationOptions || []}
            categoryOptions={result.data.categoryOptions || []}
            joiningDate={result.data.joiningDate || user.joiningDate?.toISOString() || null}
            exitDate={result.data.exitDate || user.exitDate?.toISOString() || null}
            timesheetStartDate={result.data.timesheetStartDate || null}
            aiSuggestionsEnabled={result.data.aiSuggestionsEnabled ?? true}
            copyPreviousWeekEnabled={result.data.copyPreviousWeekEnabled ?? true}
            autoSaveEnabled={result.data.autoSaveEnabled ?? true}
            autoSaveIntervalSeconds={result.data.autoSaveIntervalSeconds ?? 15}
          />
        </TimesheetErrorBoundary>
      )}
    </div>
  );
}
