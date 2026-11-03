import React from "react";
import {
  getFinanceReportData,
  getTimesheetReportsData,
} from "../../../../actions/finance";
import ReportsManagementClient from "../../../../components/ReportsManagementClient";
import { FileSpreadsheet } from "lucide-react";

export default async function ReportsPage() {
  const [reportRes, timesheetRes] = await Promise.all([
    getFinanceReportData(),
    getTimesheetReportsData(),
  ]);

  const reportsData = reportRes.success && reportRes.data ? reportRes.data : {
    monthlyRevenue: [
      { invoiceNumber: "INV-2026-0012", client: "Microsoft", project: "Azure Migration", date: "2026-06-30", amount: 50400, currency: "USD" },
    ],
    clientOutstanding: [
      { client: "Microsoft", billed: 2800000, outstanding: 80000, avgPaymentDays: 28 },
    ],
    employeeHours: [
      { employee: "Rahul", billable: 40, nonBillable: 4 },
      { employee: "John", billable: 38, nonBillable: 2 },
      { employee: "Priya", billable: 40, nonBillable: 0 },
    ],
    expenses: [
      { employee: "Rahul", project: "Azure Migration", type: "Travel", amount: 1500, currency: "INR", date: "2026-06-25", status: "PENDING" },
    ],
  };

  const timesheetData = timesheetRes.success && timesheetRes.data ? timesheetRes.data : {
    dayWise: [],
    weekWise: [],
    filters: {
      employees: [],
      projects: [],
      clients: [],
      departments: [],
    },
  };

  return (
    <div className="space-y-6">
      <header className="wp-rise" style={{ animationDelay: "40ms" }}>
        <p className="flex items-center gap-2 font-clock text-[0.62rem] font-medium uppercase tracking-[0.2em] text-muted-foreground">
          <span className="wp-live-dot size-1.5 rounded-full bg-primary shadow-[0_0_8px_1px] shadow-primary/60" />
          Finance
        </p>
        <h1 className="mt-2 flex items-center gap-3 font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          <span className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-inset ring-primary/15">
            <FileSpreadsheet className="size-5" />
          </span>
          Financial &amp; Timesheet Reports
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">
          Generate, filter, and export detailed day-wise and week-wise timesheets, billing revenue, client receivables, and audit trails.
        </p>
      </header>

      <ReportsManagementClient
        initialData={reportsData}
        initialTimesheetData={timesheetData}
      />
    </div>
  );
}
