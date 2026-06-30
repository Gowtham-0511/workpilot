import React from "react";
import { cn } from "@/lib/utils";
import { getCurrentUser } from "@/lib/auth";
import { getTimesheetForWeek, getTimesheetHistory, getLeaveTypes } from "@/actions/employee";
import WeeklyTimesheetClient from "@/components/WeeklyTimesheetClient";
import { Clock, History, AlertCircle } from "lucide-react";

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

  const result = await getTimesheetForWeek(user.id);
  const historyResult = await getTimesheetHistory(user.id);
  const history =
    historyResult.success && historyResult.data ? historyResult.data : [];

  const leaveTypesResult = await getLeaveTypes(user.countryId);
  const leaveTypes =
    leaveTypesResult.success && leaveTypesResult.data ? leaveTypesResult.data : [];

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
        <>
          <WeeklyTimesheetClient
            initialHeader={result.data.header}
            initialDays={result.data.days}
            allocatedProjects={result.data.allocatedProjects}
            projectActivities={result.data.projectActivities}
            isBench={result.data.isBench}
            weeklyHours={result.data.weeklyHours}
            workingHoursPerDay={result.data.workingHoursPerDay}
            weekendDays={result.data.weekendDays}
            employeeId={user.id}
            leaveTypes={leaveTypes}
            shiftOptions={result.data.shiftOptions || []}
            locationOptions={result.data.locationOptions || []}
            categoryOptions={result.data.categoryOptions || []}
          />

          {/* Previous timesheets */}
          {history.length > 1 && (
            <section
              className="wp-rise rounded-3xl border border-border bg-card p-6"
              style={{ animationDelay: "200ms" }}
            >
              <h2 className="mb-4 flex items-center gap-2 font-clock text-[0.62rem] font-medium uppercase tracking-[0.18em] text-muted-foreground">
                <History className="size-4 text-primary" />
                Previous Weeks
              </h2>
              <ul className="divide-y divide-border">
                {history
                  .filter((t) => t.id !== result.data!.header.id)
                  .slice(0, 10)
                  .map((timesheet) => {
                    const met =
                      timesheet.submittedHours >= timesheet.expectedHours;
                    return (
                      <li
                        key={timesheet.id}
                        className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0"
                      >
                        <span className="text-sm font-medium text-foreground">
                          {new Date(timesheet.weekStart).toLocaleDateString(
                            "en-US",
                            { month: "short", day: "numeric" }
                          )}
                          <span className="px-1.5 text-muted-foreground/50">
                            —
                          </span>
                          {new Date(timesheet.weekEnd).toLocaleDateString(
                            "en-US",
                            { month: "short", day: "numeric" }
                          )}
                        </span>
                        <div className="flex items-center gap-4">
                          <span
                            className={cn(
                              "flex flex-col items-end font-clock tabular-nums",
                              met ? "text-success" : "text-muted-foreground"
                            )}
                          >
                            <span className="text-xs">
                              {timesheet.submittedHours}/
                              {timesheet.expectedHours}h
                            </span>
                            {timesheet.coveredHours > 0 && (
                              <span className="text-[0.6rem] font-normal text-muted-foreground/70">
                                incl. {timesheet.coveredHours}h holiday / leave
                              </span>
                            )}
                          </span>
                          <span
                            className={cn(
                              "rounded-full px-2 py-0.5 font-clock text-[0.56rem] font-bold uppercase tracking-[0.12em]",
                              historyStatusStyle(timesheet.status)
                            )}
                          >
                            {timesheet.status.replace("_", " ")}
                          </span>
                        </div>
                      </li>
                    );
                  })}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  );
}
