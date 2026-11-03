import React from "react";
import { CalendarDays } from "lucide-react";
import { getFinanceLeaves } from "../../../../actions/finance-approvals";
import { getWeekRange } from "../../../../lib/finance/financeApprovalHelpers";
import FinanceLeaveApprovalsClient from "../../../../components/FinanceLeaveApprovalsClient";

export default async function FinanceLeaveApprovalsPage({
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
  const fromDate = params?.fromDate || "ALL_TIME";
  const toDate = params?.toDate || "ALL_TIME";
  const status = params?.status || "ALL";
  const search = params?.search || "";

  const res = await getFinanceLeaves({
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
        totalDays: 0,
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
            <CalendarDays className="size-5" />
          </span>
          Leave Approvals
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">
          Review and approve or reject employee leave requests. Finance
          decisions override the standard manager approval chain.
        </p>
      </header>

      <FinanceLeaveApprovalsClient
        initialRows={rows}
        initialStats={stats}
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

