import React from "react";
import { getCurrentUser } from "@/lib/auth";
import { getDMReportsData } from "@/actions/dm";
import DMReportsClient from "@/components/DMReportsClient";

export default async function DMReportsPage() {
  const user = await getCurrentUser();
  if (!user) return null;

  const reportsRes = await getDMReportsData(user.id);
  const reports = reportsRes.success && reportsRes.data ? reportsRes.data : {
    allocationsReport: [],
    weeklyTimesheetSummary: [],
    billableHours: 0,
    nonBillableHours: 0
  };

  return (
    <div className="space-y-6">
      <header className="min-w-0">
        <p className="font-clock text-[0.68rem] uppercase tracking-[0.24em] text-muted-foreground">
          Delivery Management · Reporting
        </p>
        <h1 className="mt-2 font-display text-2xl font-semibold tracking-tight sm:text-3xl">
          Project Reports
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
          Generate, filter, and export delivery logs, staffing allocations, and billable hour
          utilization sheets.
        </p>
      </header>

      <DMReportsClient
        allocationsReport={reports.allocationsReport}
        weeklyTimesheetSummary={reports.weeklyTimesheetSummary}
        billableHours={reports.billableHours}
        nonBillableHours={reports.nonBillableHours}
      />
    </div>
  );
}
