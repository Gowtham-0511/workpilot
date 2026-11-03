"use client";

import React, { useState, useTransition } from "react";
import {
  FileSpreadsheet,
  Download,
  Users,
  TrendingUp,
  ShieldAlert,
  Calendar,
  Clock,
  Filter,
  Loader2,
  RefreshCw,
  Building2,
  Briefcase,
  Layers,
  MapPin,
  CheckCircle2,
} from "lucide-react";
import {
  getTimesheetReportsData,
  DayWiseTimesheetReportItem,
  WeekWiseTimesheetReportItem,
  TimesheetReportsFilter,
} from "../actions/finance";
import { SearchableSelect } from "@/components/ui/searchable-select";

interface RevenueReportItem {
  invoiceNumber: string;
  client: string;
  project: string;
  date: string;
  amount: number;
  currency: string;
}

interface ClientOutstandingItem {
  client: string;
  billed: number;
  outstanding: number;
  avgPaymentDays: number;
}

interface EmployeeHoursItem {
  employee: string;
  billable: number;
  nonBillable: number;
}

interface ExpenseReportItem {
  employee: string;
  project: string;
  type: string;
  amount: number;
  currency: string;
  date: string;
  status: string;
}

interface ReportsData {
  monthlyRevenue: RevenueReportItem[];
  clientOutstanding: ClientOutstandingItem[];
  employeeHours: EmployeeHoursItem[];
  expenses: ExpenseReportItem[];
}

interface TimesheetReportsData {
  dayWise: DayWiseTimesheetReportItem[];
  weekWise: WeekWiseTimesheetReportItem[];
  filters: {
    employees: { id: string; displayName: string; employeeCode: string }[];
    projects: { id: string; name: string; projectCode: string; clientId: string }[];
    clients: { id: string; name: string }[];
    departments: { id: string; name: string; code: string }[];
  };
}

interface ReportsManagementClientProps {
  initialData: ReportsData;
  initialTimesheetData: TimesheetReportsData;
}

const TABS = [
  { key: "day_timesheets", label: "Day-wise Timesheets", icon: Calendar },
  { key: "week_timesheets", label: "Week-wise Timesheets", icon: Clock },
  { key: "revenue", label: "Monthly Revenue", icon: TrendingUp },
  { key: "outstanding", label: "Client Outstanding", icon: ShieldAlert },
  { key: "hours", label: "Employee Hours", icon: Users },
  { key: "expenses", label: "Expense Audit", icon: FileSpreadsheet },
] as const;

type TabKey = (typeof TABS)[number]["key"];

const STATUS_BADGE: Record<string, string> = {
  APPROVED:
    "bg-emerald-500/10 text-emerald-600 ring-emerald-500/20 dark:text-emerald-400",
  REJECTED: "bg-rose-500/10 text-rose-600 ring-rose-500/20 dark:text-rose-400",
  PENDING: "bg-amber-500/10 text-amber-600 ring-amber-500/20 dark:text-amber-400",
  SUBMITTED: "bg-blue-500/10 text-blue-600 ring-blue-500/20 dark:text-blue-400",
  PARTIALLY_APPROVED: "bg-indigo-500/10 text-indigo-600 ring-indigo-500/20 dark:text-indigo-400",
  DRAFT: "bg-muted text-muted-foreground ring-border",
  OVERDUE: "bg-amber-500/10 text-amber-600 ring-amber-500/20 dark:text-amber-400",
};

const theadClass =
  "border-b border-border bg-muted/40 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground";

export default function ReportsManagementClient({
  initialData,
  initialTimesheetData,
}: ReportsManagementClientProps) {
  const [activeTab, setActiveTab] = useState<TabKey>("day_timesheets");
  const [timesheetData, setTimesheetData] =
    useState<TimesheetReportsData>(initialTimesheetData);
  const [isPending, startTransition] = useTransition();

  // Filters State
  const [filters, setFilters] = useState<TimesheetReportsFilter>({
    startDate: "",
    endDate: "",
    employeeId: "ALL",
    projectId: "ALL",
    clientId: "ALL",
    departmentId: "ALL",
    status: "ALL",
    billingType: "ALL",
  });

  const handleFilterChange = (key: keyof TimesheetReportsFilter, value: string) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  const handleApplyFilter = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    startTransition(async () => {
      const res = await getTimesheetReportsData(filters);
      if (res.success && res.data) {
        setTimesheetData(res.data);
      }
    });
  };

  const handleResetFilters = () => {
    const emptyFilters: TimesheetReportsFilter = {
      startDate: "",
      endDate: "",
      employeeId: "ALL",
      projectId: "ALL",
      clientId: "ALL",
      departmentId: "ALL",
      status: "ALL",
      billingType: "ALL",
    };
    setFilters(emptyFilters);
    startTransition(async () => {
      const res = await getTimesheetReportsData(emptyFilters);
      if (res.success && res.data) {
        setTimesheetData(res.data);
      }
    });
  };

  const downloadCSV = (filename: string, csvContent: string) => {
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", filename);
    link.style.visibility = "hidden";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleExport = () => {
    let headers: string[] = [];
    let rows: string[][] = [];
    let filename = "report.csv";

    if (activeTab === "day_timesheets") {
      filename = `day_wise_timesheet_report_${new Date().toISOString().split("T")[0]}.csv`;
      headers = [
        "Work Date",
        "Day",
        "Employee Code",
        "Employee Name",
        "Email",
        "Department",
        "Designation",
        "Client",
        "Project Code",
        "Project Name",
        "Activity",
        "Category",
        "Location",
        "Shift",
        "Billing Type",
        "Hours",
        "Hourly Rate",
        "Billable Amount",
        "Currency",
        "Approval Status",
        "Timesheet Status",
        "Description",
      ];
      rows = timesheetData.dayWise.map((item) => [
        item.workDate,
        item.dayName,
        item.employeeCode,
        item.employeeName,
        item.employeeEmail,
        item.department,
        item.designation,
        item.clientName,
        item.projectCode,
        item.projectName,
        item.activityName,
        item.categoryName,
        item.workLocation,
        item.shift,
        item.billingType,
        String(item.hours),
        String(item.hourlyRate || 0),
        String(item.billableAmount || 0),
        item.currencyCode || "USD",
        item.approvalStatus,
        item.timesheetStatus,
        item.description,
      ]);
    } else if (activeTab === "week_timesheets") {
      filename = `week_wise_timesheet_report_${new Date().toISOString().split("T")[0]}.csv`;
      headers = [
        "Week Period",
        "Week Start",
        "Week End",
        "Employee Code",
        "Employee Name",
        "Email",
        "Department",
        "Designation",
        "Expected Hours",
        "Submitted Hours",
        "Billable Hours",
        "Non-Billable Hours",
        "Timesheet Status",
        "Submitted Date",
        "Projects Worked",
      ];
      rows = timesheetData.weekWise.map((item) => [
        item.periodLabel,
        item.weekStart,
        item.weekEnd,
        item.employeeCode,
        item.employeeName,
        item.employeeEmail,
        item.department,
        item.designation,
        String(item.expectedHours),
        String(item.submittedHours),
        String(item.billableHours),
        String(item.nonBillableHours),
        item.status,
        item.submittedAt || "—",
        item.projects.join("; "),
      ]);
    } else if (activeTab === "revenue") {
      filename = "monthly_revenue_report.csv";
      headers = [
        "Invoice Number",
        "Client",
        "Project",
        "Payment Date",
        "Amount",
        "Currency",
      ];
      rows = initialData.monthlyRevenue.map((item) => [
        item.invoiceNumber,
        item.client,
        item.project,
        item.date,
        String(item.amount),
        item.currency,
      ]);
    } else if (activeTab === "outstanding") {
      filename = "client_billing_and_outstanding.csv";
      headers = [
        "Client Name",
        "Billed Revenue",
        "Outstanding Balance",
        "Avg Payment Days",
      ];
      rows = initialData.clientOutstanding.map((item) => [
        item.client,
        String(item.billed),
        String(item.outstanding),
        String(item.avgPaymentDays),
      ]);
    } else if (activeTab === "hours") {
      filename = "employee_billable_hours.csv";
      headers = [
        "Employee Name",
        "Billable Hours",
        "Non-Billable Hours",
        "Total Hours",
      ];
      rows = initialData.employeeHours.map((item) => [
        item.employee,
        String(item.billable),
        String(item.nonBillable),
        String(item.billable + item.nonBillable),
      ]);
    } else {
      filename = "expenses_reimbursement_report.csv";
      headers = [
        "Employee",
        "Project Name",
        "Expense Category",
        "Date",
        "Amount",
        "Currency",
        "Status",
      ];
      rows = initialData.expenses.map((item) => [
        item.employee,
        item.project,
        item.type,
        item.date,
        String(item.amount),
        item.currency,
        item.status,
      ]);
    }

    const csvContent = [
      headers.join(","),
      ...rows.map((row) =>
        row.map((v) => `"${(v || "").replace(/"/g, '""')}"`).join(",")
      ),
    ].join("\n");
    downloadCSV(filename, csvContent);
  };

  const headings: Record<TabKey, { title: string; subtitle: string }> = {
    day_timesheets: {
      title: "Day-wise Timesheet Detailed Report",
      subtitle:
        "Granular daily work logs with project codes, activities, rates, billing types, and approval states.",
    },
    week_timesheets: {
      title: "Week-wise Timesheet Summary Report",
      subtitle:
        "Weekly aggregated timesheets tracking expected vs submitted hours, billable ratios, and submission dates.",
    },
    revenue: {
      title: "Monthly Revenue Report",
      subtitle: "Audit trail of paid client invoices.",
    },
    outstanding: {
      title: "Client Outstanding Balance",
      subtitle: "Client ledger — billed vs pending collections.",
    },
    hours: {
      title: "Employee Billable Hours",
      subtitle: "Audit of logged employee resource hours.",
    },
    expenses: {
      title: "Expense Reimbursements Registry",
      subtitle: "Historical list of approved or rejected expenses.",
    },
  };

  // Day-wise summary stats
  const totalDayHours = timesheetData.dayWise.reduce((sum, r) => sum + r.hours, 0);
  const totalBillableDayHours = timesheetData.dayWise
    .filter((r) => r.billingType === "BILLABLE")
    .reduce((sum, r) => sum + r.hours, 0);
  const totalDayAmount = timesheetData.dayWise.reduce(
    (sum, r) => sum + (r.billableAmount || 0),
    0
  );

  // Week-wise summary stats
  const totalWeekExpected = timesheetData.weekWise.reduce(
    (sum, r) => sum + r.expectedHours,
    0
  );
  const totalWeekSubmitted = timesheetData.weekWise.reduce(
    (sum, r) => sum + r.submittedHours,
    0
  );

  const isTimesheetTab =
    activeTab === "day_timesheets" || activeTab === "week_timesheets";

  return (
    <div className="space-y-6">
      {/* Tab Navigation & Export */}
      <div className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="wp-scroll flex gap-2 overflow-x-auto pb-1 sm:pb-0">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                aria-pressed={active}
                className={`inline-flex cursor-pointer select-none items-center gap-1.5 whitespace-nowrap rounded-lg border px-3.5 py-2 text-xs font-semibold transition ${
                  active
                    ? "border-primary/30 bg-primary/10 text-primary"
                    : "border-border bg-muted/40 text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                <Icon className="size-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>

        <button
          onClick={handleExport}
          className="inline-flex cursor-pointer select-none items-center justify-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground shadow-sm transition hover:bg-primary/90"
        >
          <Download className="size-4" />
          Export CSV
        </button>
      </div>

      {/* Timesheet Filters Filter Bar */}
      {isTimesheetTab && (
        <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <h4 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              <Filter className="size-3.5 text-primary" /> Filter Timesheets
            </h4>
            <button
              type="button"
              onClick={handleResetFilters}
              disabled={isPending}
              className="inline-flex items-center gap-1 text-xs text-muted-foreground transition hover:text-foreground"
            >
              <RefreshCw className="size-3" /> Reset Filters
            </button>
          </div>

          <form
            onSubmit={handleApplyFilter}
            className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-8"
          >
            {/* Start Date */}
            <div>
              <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                From Date
              </label>
              <input
                type="date"
                value={filters.startDate}
                onChange={(e) => handleFilterChange("startDate", e.target.value)}
                className="w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs text-foreground shadow-xs focus:border-primary focus:outline-none"
              />
            </div>

            {/* End Date */}
            <div>
              <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                To Date
              </label>
              <input
                type="date"
                value={filters.endDate}
                onChange={(e) => handleFilterChange("endDate", e.target.value)}
                className="w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs text-foreground shadow-xs focus:border-primary focus:outline-none"
              />
            </div>

            {/* Employee */}
            <div>
              <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Employee
              </label>
              <SearchableSelect
                options={[
                  { value: "ALL", label: "All Employees" },
                  ...timesheetData.filters.employees.map((emp) => ({
                    value: emp.id,
                    label: emp.displayName,
                    subLabel: emp.employeeCode,
                  })),
                ]}
                value={filters.employeeId || "ALL"}
                onChange={(val) => handleFilterChange("employeeId", val)}
                placeholder="All Employees"
                searchPlaceholder="Search employee name or code..."
                className="w-full text-xs"
              />
            </div>

            {/* Client */}
            <div>
              <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Client
              </label>
              <SearchableSelect
                options={[
                  { value: "ALL", label: "All Clients" },
                  ...timesheetData.filters.clients.map((c) => ({
                    value: c.id,
                    label: c.name,
                  })),
                ]}
                value={filters.clientId || "ALL"}
                onChange={(val) => handleFilterChange("clientId", val)}
                placeholder="All Clients"
                searchPlaceholder="Search client..."
                className="w-full text-xs"
              />
            </div>

            {/* Project */}
            <div>
              <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Project
              </label>
              <SearchableSelect
                options={[
                  { value: "ALL", label: "All Projects" },
                  ...timesheetData.filters.projects.map((p) => ({
                    value: p.id,
                    label: p.name,
                    subLabel: p.projectCode,
                  })),
                ]}
                value={filters.projectId || "ALL"}
                onChange={(val) => handleFilterChange("projectId", val)}
                placeholder="All Projects"
                searchPlaceholder="Search project name or code..."
                className="w-full text-xs"
              />
            </div>

            {/* Department */}
            <div>
              <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Department
              </label>
              <SearchableSelect
                options={[
                  { value: "ALL", label: "All Departments" },
                  ...timesheetData.filters.departments.map((d) => ({
                    value: d.id,
                    label: d.name,
                    subLabel: d.code,
                  })),
                ]}
                value={filters.departmentId || "ALL"}
                onChange={(val) => handleFilterChange("departmentId", val)}
                placeholder="All Departments"
                searchPlaceholder="Search department..."
                className="w-full text-xs"
              />
            </div>

            {/* Billing Type */}
            <div>
              <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Billing Type
              </label>
              <SearchableSelect
                options={[
                  { value: "ALL", label: "All Types" },
                  { value: "BILLABLE", label: "Billable" },
                  { value: "NON_BILLABLE", label: "Non-Billable" },
                ]}
                value={filters.billingType || "ALL"}
                onChange={(val) => handleFilterChange("billingType", val)}
                placeholder="All Types"
                searchPlaceholder="Search type..."
                className="w-full text-xs"
              />
            </div>

            {/* Action */}
            <div className="flex items-end">
              <button
                type="submit"
                disabled={isPending}
                className="inline-flex w-full cursor-pointer select-none items-center justify-center gap-1.5 rounded-lg bg-primary py-2 text-xs font-semibold text-primary-foreground shadow-xs transition hover:bg-primary/90 disabled:opacity-60"
              >
                {isPending ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <Filter className="size-3.5" />
                )}
                Filter
              </button>
            </div>
          </form>

          {/* Quick Metrics Cards */}
          <div className="mt-4 grid grid-cols-2 gap-3 border-t border-border pt-4 sm:grid-cols-4">
            {activeTab === "day_timesheets" ? (
              <>
                <div className="rounded-xl border border-border/70 bg-muted/20 p-3">
                  <span className="block text-[10px] font-semibold uppercase text-muted-foreground">
                    Total Daily Entries
                  </span>
                  <span className="mt-0.5 block font-display text-lg font-bold text-foreground">
                    {timesheetData.dayWise.length}
                  </span>
                </div>
                <div className="rounded-xl border border-border/70 bg-muted/20 p-3">
                  <span className="block text-[10px] font-semibold uppercase text-muted-foreground">
                    Total Hours Logged
                  </span>
                  <span className="mt-0.5 block font-display text-lg font-bold text-foreground">
                    {totalDayHours.toFixed(1)} hrs
                  </span>
                </div>
                <div className="rounded-xl border border-border/70 bg-muted/20 p-3">
                  <span className="block text-[10px] font-semibold uppercase text-muted-foreground">
                    Billable Hours
                  </span>
                  <span className="mt-0.5 block font-display text-lg font-bold text-emerald-600 dark:text-emerald-400">
                    {totalBillableDayHours.toFixed(1)} hrs
                  </span>
                </div>
                <div className="rounded-xl border border-border/70 bg-muted/20 p-3">
                  <span className="block text-[10px] font-semibold uppercase text-muted-foreground">
                    Estimated Billable Value
                  </span>
                  <span className="mt-0.5 block font-display text-lg font-bold text-foreground">
                    ${totalDayAmount.toLocaleString()}
                  </span>
                </div>
              </>
            ) : (
              <>
                <div className="rounded-xl border border-border/70 bg-muted/20 p-3">
                  <span className="block text-[10px] font-semibold uppercase text-muted-foreground">
                    Weekly Timesheets
                  </span>
                  <span className="mt-0.5 block font-display text-lg font-bold text-foreground">
                    {timesheetData.weekWise.length}
                  </span>
                </div>
                <div className="rounded-xl border border-border/70 bg-muted/20 p-3">
                  <span className="block text-[10px] font-semibold uppercase text-muted-foreground">
                    Expected Hours
                  </span>
                  <span className="mt-0.5 block font-display text-lg font-bold text-foreground">
                    {totalWeekExpected.toFixed(1)} hrs
                  </span>
                </div>
                <div className="rounded-xl border border-border/70 bg-muted/20 p-3">
                  <span className="block text-[10px] font-semibold uppercase text-muted-foreground">
                    Submitted Hours
                  </span>
                  <span className="mt-0.5 block font-display text-lg font-bold text-emerald-600 dark:text-emerald-400">
                    {totalWeekSubmitted.toFixed(1)} hrs
                  </span>
                </div>
                <div className="rounded-xl border border-border/70 bg-muted/20 p-3">
                  <span className="block text-[10px] font-semibold uppercase text-muted-foreground">
                    Compliance Rate
                  </span>
                  <span className="mt-0.5 block font-display text-lg font-bold text-foreground">
                    {totalWeekExpected > 0
                      ? `${Math.min(100, Math.round((totalWeekSubmitted / totalWeekExpected) * 100))}%`
                      : "100%"}
                  </span>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Report Tables */}
      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <div className="flex flex-col gap-1 border-b border-border p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-sm font-semibold text-foreground">
              {headings[activeTab].title}
            </h3>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {headings[activeTab].subtitle}
            </p>
          </div>

          {activeTab === "day_timesheets" && (
            <span className="text-xs text-muted-foreground">
              Showing {timesheetData.dayWise.length} records
            </span>
          )}
          {activeTab === "week_timesheets" && (
            <span className="text-xs text-muted-foreground">
              Showing {timesheetData.weekWise.length} weekly periods
            </span>
          )}
        </div>

        <div className="overflow-x-auto">
          {/* 1. Day-wise Timesheets */}
          {activeTab === "day_timesheets" && (
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className={theadClass}>
                  <th className="p-4">Date / Day</th>
                  <th className="p-4">Employee</th>
                  <th className="p-4">Client &amp; Project</th>
                  <th className="p-4">Activity &amp; Category</th>
                  <th className="p-4">Type</th>
                  <th className="p-4 text-right">Hours</th>
                  <th className="p-4 text-right">Rate</th>
                  <th className="p-4 text-right">Amount</th>
                  <th className="p-4">Status</th>
                  <th className="p-4">Description</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border text-muted-foreground">
                {timesheetData.dayWise.map((item) => (
                  <tr key={item.id} className="transition hover:bg-muted/40">
                    <td className="p-4 whitespace-nowrap">
                      <span className="block font-semibold text-foreground tabular-nums">
                        {item.workDate}
                      </span>
                      <span className="text-[10px] text-muted-foreground">
                        {item.dayName}
                      </span>
                    </td>
                    <td className="p-4 whitespace-nowrap">
                      <span className="block font-medium text-foreground">
                        {item.employeeName}
                      </span>
                      <span className="text-[10px] text-muted-foreground">
                        {item.employeeCode} · {item.department}
                      </span>
                    </td>
                    <td className="p-4 whitespace-nowrap">
                      <span className="block font-semibold text-foreground">
                        {item.projectName}
                      </span>
                      <span className="text-[10px] text-muted-foreground">
                        {item.clientName} ({item.projectCode})
                      </span>
                    </td>
                    <td className="p-4 whitespace-nowrap">
                      <span className="block text-foreground">
                        {item.activityName}
                      </span>
                      <span className="text-[10px] text-muted-foreground">
                        {item.categoryName} · {item.workLocation}
                      </span>
                    </td>
                    <td className="p-4 whitespace-nowrap">
                      <span
                        className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                          item.billingType === "BILLABLE"
                            ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                            : "bg-muted text-muted-foreground"
                        }`}
                      >
                        {item.billingType === "BILLABLE" ? "Billable" : "Non-Billable"}
                      </span>
                    </td>
                    <td className="p-4 text-right font-bold text-foreground tabular-nums whitespace-nowrap">
                      {item.hours} hrs
                    </td>
                    <td className="p-4 text-right text-muted-foreground tabular-nums whitespace-nowrap">
                      {item.hourlyRate ? `$${item.hourlyRate}/hr` : "—"}
                    </td>
                    <td className="p-4 text-right font-semibold text-foreground tabular-nums whitespace-nowrap">
                      {item.billableAmount ? `$${item.billableAmount.toLocaleString()}` : "—"}
                    </td>
                    <td className="p-4 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center rounded-full px-2 py-0.5 text-[9px] font-semibold ring-1 ring-inset ${
                          STATUS_BADGE[item.approvalStatus] ?? STATUS_BADGE.PENDING
                        }`}
                      >
                        {item.approvalStatus}
                      </span>
                    </td>
                    <td className="max-w-xs truncate p-4 text-xs text-muted-foreground" title={item.description}>
                      {item.description || "—"}
                    </td>
                  </tr>
                ))}
                {timesheetData.dayWise.length === 0 && (
                  <EmptyRow colSpan={10} text="No day-wise timesheet entries found matching criteria." />
                )}
              </tbody>
            </table>
          )}

          {/* 2. Week-wise Timesheets */}
          {activeTab === "week_timesheets" && (
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className={theadClass}>
                  <th className="p-4">Week Period</th>
                  <th className="p-4">Employee</th>
                  <th className="p-4">Department &amp; Designation</th>
                  <th className="p-4 text-right">Expected</th>
                  <th className="p-4 text-right">Submitted</th>
                  <th className="p-4 text-right">Billable</th>
                  <th className="p-4 text-right">Non-Billable</th>
                  <th className="p-4">Projects</th>
                  <th className="p-4">Status</th>
                  <th className="p-4">Submitted At</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border text-muted-foreground">
                {timesheetData.weekWise.map((item) => (
                  <tr key={item.id} className="transition hover:bg-muted/40">
                    <td className="p-4 font-semibold text-foreground tabular-nums whitespace-nowrap">
                      {item.periodLabel}
                    </td>
                    <td className="p-4 whitespace-nowrap">
                      <span className="block font-medium text-foreground">
                        {item.employeeName}
                      </span>
                      <span className="text-[10px] text-muted-foreground">
                        {item.employeeCode} · {item.employeeEmail}
                      </span>
                    </td>
                    <td className="p-4 whitespace-nowrap">
                      <span className="block text-foreground">{item.department}</span>
                      <span className="text-[10px] text-muted-foreground">{item.designation}</span>
                    </td>
                    <td className="p-4 text-right tabular-nums whitespace-nowrap">
                      {item.expectedHours} hrs
                    </td>
                    <td className="p-4 text-right font-bold text-foreground tabular-nums whitespace-nowrap">
                      {item.submittedHours} hrs
                    </td>
                    <td className="p-4 text-right font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums whitespace-nowrap">
                      {item.billableHours} hrs
                    </td>
                    <td className="p-4 text-right text-muted-foreground tabular-nums whitespace-nowrap">
                      {item.nonBillableHours} hrs
                    </td>
                    <td className="p-4 max-w-xs truncate" title={item.projects.join(", ")}>
                      {item.projects.length > 0 ? item.projects.join(", ") : "—"}
                    </td>
                    <td className="p-4 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center rounded-full px-2 py-0.5 text-[9px] font-semibold ring-1 ring-inset ${
                          STATUS_BADGE[item.status] ?? STATUS_BADGE.DRAFT
                        }`}
                      >
                        {item.status}
                      </span>
                    </td>
                    <td className="p-4 text-xs text-muted-foreground tabular-nums whitespace-nowrap">
                      {item.submittedAt || "—"}
                    </td>
                  </tr>
                ))}
                {timesheetData.weekWise.length === 0 && (
                  <EmptyRow colSpan={10} text="No week-wise timesheets found matching criteria." />
                )}
              </tbody>
            </table>
          )}

          {/* 3. Monthly Revenue */}
          {activeTab === "revenue" && (
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className={theadClass}>
                  <th className="p-4">Invoice #</th>
                  <th className="p-4">Client</th>
                  <th className="p-4">Project</th>
                  <th className="p-4">Payment Date</th>
                  <th className="p-4 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border text-muted-foreground">
                {initialData.monthlyRevenue.map((item, idx) => (
                  <tr key={idx} className="transition hover:bg-muted/40">
                    <td className="p-4 font-mono font-semibold text-foreground">
                      {item.invoiceNumber}
                    </td>
                    <td className="p-4 font-medium text-foreground">
                      {item.client}
                    </td>
                    <td className="p-4">{item.project}</td>
                    <td className="p-4 tabular-nums">{item.date}</td>
                    <td className="p-4 text-right font-bold text-emerald-600 tabular-nums dark:text-emerald-400">
                      {item.currency} {item.amount.toLocaleString()}
                    </td>
                  </tr>
                ))}
                {initialData.monthlyRevenue.length === 0 && (
                  <EmptyRow colSpan={5} text="No paid invoices found in this period." />
                )}
              </tbody>
            </table>
          )}

          {/* 4. Client Outstanding */}
          {activeTab === "outstanding" && (
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className={theadClass}>
                  <th className="p-4">Client</th>
                  <th className="p-4 text-right">Total Billed</th>
                  <th className="p-4 text-right">Outstanding</th>
                  <th className="p-4 text-right">Avg Payment Days</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border text-muted-foreground">
                {initialData.clientOutstanding.map((item, idx) => (
                  <tr key={idx} className="transition hover:bg-muted/40">
                    <td className="p-4 font-semibold text-foreground">
                      {item.client}
                    </td>
                    <td className="p-4 text-right font-medium text-foreground tabular-nums">
                      ${item.billed.toLocaleString()}
                    </td>
                    <td className="p-4 text-right font-bold text-rose-600 tabular-nums dark:text-rose-400">
                      ${item.outstanding.toLocaleString()}
                    </td>
                    <td className="p-4 text-right tabular-nums">
                      {item.avgPaymentDays} days
                    </td>
                  </tr>
                ))}
                {initialData.clientOutstanding.length === 0 && (
                  <EmptyRow colSpan={4} text="No client receivables data recorded." />
                )}
              </tbody>
            </table>
          )}

          {/* 5. Employee Hours Summary */}
          {activeTab === "hours" && (
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className={theadClass}>
                  <th className="p-4">Employee Name</th>
                  <th className="p-4 text-right">Billable Hours</th>
                  <th className="p-4 text-right">Non-Billable Hours</th>
                  <th className="p-4 text-right">Total Hours</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border text-muted-foreground">
                {initialData.employeeHours.map((item, idx) => (
                  <tr key={idx} className="transition hover:bg-muted/40">
                    <td className="p-4 font-semibold text-foreground">
                      {item.employee}
                    </td>
                    <td className="p-4 text-right font-medium text-primary tabular-nums">
                      {item.billable} hrs
                    </td>
                    <td className="p-4 text-right tabular-nums">
                      {item.nonBillable} hrs
                    </td>
                    <td className="p-4 text-right font-bold text-foreground tabular-nums">
                      {item.billable + item.nonBillable} hrs
                    </td>
                  </tr>
                ))}
                {initialData.employeeHours.length === 0 && (
                  <EmptyRow colSpan={4} text="No employee timesheet hours logged." />
                )}
              </tbody>
            </table>
          )}

          {/* 6. Expenses */}
          {activeTab === "expenses" && (
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className={theadClass}>
                  <th className="p-4">Employee</th>
                  <th className="p-4">Project</th>
                  <th className="p-4">Category</th>
                  <th className="p-4">Date</th>
                  <th className="p-4 text-right">Amount</th>
                  <th className="p-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border text-muted-foreground">
                {initialData.expenses.map((item, idx) => (
                  <tr key={idx} className="transition hover:bg-muted/40">
                    <td className="p-4 font-semibold text-foreground">
                      {item.employee}
                    </td>
                    <td className="p-4">{item.project}</td>
                    <td className="p-4">{item.type}</td>
                    <td className="p-4 tabular-nums">{item.date}</td>
                    <td className="p-4 text-right font-bold text-foreground tabular-nums">
                      {item.currency} {item.amount.toLocaleString()}
                    </td>
                    <td className="p-4">
                      <span
                        className={`inline-flex items-center rounded-full px-2 py-0.5 text-[9px] font-semibold ring-1 ring-inset ${
                          STATUS_BADGE[item.status] ?? STATUS_BADGE.PENDING
                        }`}
                      >
                        {item.status}
                      </span>
                    </td>
                  </tr>
                ))}
                {initialData.expenses.length === 0 && (
                  <EmptyRow colSpan={6} text="No expense items submitted." />
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}

function EmptyRow({ colSpan, text }: { colSpan: number; text: string }) {
  return (
    <tr>
      <td
        colSpan={colSpan}
        className="p-12 text-center text-xs text-muted-foreground"
      >
        {text}
      </td>
    </tr>
  );
}
