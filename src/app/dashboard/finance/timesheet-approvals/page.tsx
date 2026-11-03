import React from "react";
import { Clock } from "lucide-react";
import { getFinanceTimesheets } from "../../../../actions/finance-approvals";
import { getWeekRange } from "../../../../lib/finance/financeApprovalHelpers";
import FinanceTimesheetApprovalsClient from "../../../../components/FinanceTimesheetApprovalsClient";

export default async function FinanceTimesheetApprovalsPage({
  searchParams,
}: {
  searchParams?: Promise<{
    fromDate?: string;
    toDate?: string;
    status?: string;
    search?: string;
  }>;
}) {
  const params = searchParams ? await searchParams : {};
  const currentWeek = getWeekRange();

  // Default to current week boundaries
  const fromDate = params?.fromDate || currentWeek.startDateStr;
  const toDate = params?.toDate || currentWeek.endDateStr;
  const status = params?.status || "ALL";
  const search = params?.search || "";

  const res = await getFinanceTimesheets({
    fromDate: fromDate === "ALL_TIME" ? undefined : fromDate,
    toDate: toDate === "ALL_TIME" ? undefined : toDate,
    status: status === "ALL" ? undefined : status,
    search: search.trim() ? search.trim() : undefined,
  });

  const rows = res.success ? res.data.rows : [];
  const stats = res.success
    ? res.data.stats
    : {
        totalCount: 0,
        pendingCount: 0,
        approvedCount: 0,
        rejectedCount: 0,
        overdueCount: 0,
        totalHours: 0,
      };

  return (
    <div className="space-y-6">
      <header>
        <p className="flex items-center gap-2 font-clock text-[0.62rem] font-medium uppercase tracking-[0.2em] text-muted-foreground">
          <span className="size-1.5 rounded-full bg-primary" />
          Finance Operations
        </p>
        <h1 className="mt-2 flex items-center gap-3 font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          <span className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-inset ring-primary/15">
            <Clock className="size-5" />
          </span>
          Timesheet Approvals
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">
          Review and approve or reject employee timesheets. Finance decisions
          override the standard manager approval chain and prepare work for billing.
        </p>
      </header>

      <FinanceTimesheetApprovalsClient
        initialRows={rows}
        initialStats={stats}
        initialWeekRange={currentWeek}
        initialFilters={{
          fromDate,
          toDate,
          status,
          search,
        }}
      />
    </div>
  );
}

