import { readLeaveCalendar } from "@/lib/leave/repository";
import React from "react";
import { getCurrentUser } from "@/lib/auth";
import { getLeaveTypes, getLeaveHistory } from "@/actions/employee";
import EmployeeLeaveClient from "@/components/EmployeeLeaveClient";
import { CalendarDays } from "lucide-react";

export default async function EmployeeLeavePage() {
  const user = await getCurrentUser();
  if (!user) return null;

  const [typesResult, historyResult, calendar] = await Promise.all([
    getLeaveTypes(user.countryId),
    getLeaveHistory(user.id),
    readLeaveCalendar(user.id),
  ]);

  const leaveTypes =
    typesResult.success && typesResult.data ? typesResult.data : [];
  const leaveHistory =
    historyResult.success && historyResult.data ? historyResult.data : [];

  return (
    <div className="space-y-7">
      <header className="wp-rise" style={{ animationDelay: "40ms" }}>
        <p className="flex items-center gap-2 font-clock text-[0.62rem] font-medium uppercase tracking-[0.2em] text-muted-foreground">
          <span className="wp-live-dot size-1.5 rounded-full bg-primary shadow-[0_0_8px_1px] shadow-primary/60" />
          Time Off
        </p>
        <h1 className="mt-2 flex items-center gap-3 font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          <span className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-inset ring-primary/15">
            <CalendarDays className="size-5" />
          </span>
          Leave
        </h1>
        <p className="mt-1.5 text-sm text-muted-foreground">
          Request time off and track where each request stands.
        </p>
      </header>

      <EmployeeLeaveClient
        leaveTypes={leaveTypes}
        leaveHistory={leaveHistory}
        employeeId={user.id}
        calendar={calendar}
      />
    </div>
  );
}
