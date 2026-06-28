"use client";

import React, { useState } from "react";
import {
  FileSpreadsheet,
  Download,
  Users,
  TrendingUp,
  ShieldAlert,
} from "lucide-react";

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

interface ReportsManagementClientProps {
  initialData: ReportsData;
}

const TABS = [
  { key: "revenue", label: "Monthly Revenue", icon: TrendingUp },
  { key: "outstanding", label: "Client Outstanding", icon: ShieldAlert },
  { key: "hours", label: "Employee Hours", icon: Users },
  { key: "expenses", label: "Expense Audit", icon: FileSpreadsheet },
] as const;

const STATUS_BADGE: Record<string, string> = {
  APPROVED:
    "bg-emerald-500/10 text-emerald-600 ring-emerald-500/20 dark:text-emerald-400",
  REJECTED: "bg-rose-500/10 text-rose-600 ring-rose-500/20 dark:text-rose-400",
  PENDING: "bg-amber-500/10 text-amber-600 ring-amber-500/20 dark:text-amber-400",
};

const theadClass =
  "border-b border-border bg-muted/40 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground";

export default function ReportsManagementClient({
  initialData,
}: ReportsManagementClientProps) {
  const [activeTab, setActiveTab] = useState<
    "revenue" | "outstanding" | "hours" | "expenses"
  >("revenue");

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

    if (activeTab === "revenue") {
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
        row.map((v) => `"${v.replace(/"/g, '""')}"`).join(",")
      ),
    ].join("\n");
    downloadCSV(filename, csvContent);
  };

  const headings: Record<string, { title: string; subtitle: string }> = {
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

  return (
    <div className="space-y-6">
      {/* Export & Actions Banner */}
      <div className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="wp-scroll flex gap-2 overflow-x-auto">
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

      {/* Report Tables */}
      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <div className="border-b border-border p-5">
          <h3 className="text-sm font-semibold text-foreground">
            {headings[activeTab].title}
          </h3>
          <p className="mt-1 text-xs text-muted-foreground">
            {headings[activeTab].subtitle}
          </p>
        </div>

        <div className="overflow-x-auto">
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
                    <td className="p-4 font-semibold text-foreground">
                      {item.invoiceNumber}
                    </td>
                    <td className="p-4 text-foreground">{item.client}</td>
                    <td className="p-4">{item.project}</td>
                    <td className="p-4 tabular-nums">{item.date}</td>
                    <td className="p-4 text-right font-bold text-emerald-600 tabular-nums dark:text-emerald-400">
                      {item.currency} {item.amount.toLocaleString()}
                    </td>
                  </tr>
                ))}
                {initialData.monthlyRevenue.length === 0 && (
                  <EmptyRow colSpan={5} text="No revenue data found." />
                )}
              </tbody>
            </table>
          )}

          {activeTab === "outstanding" && (
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className={theadClass}>
                  <th className="p-4">Client Name</th>
                  <th className="p-4 text-right">Paid Revenue</th>
                  <th className="p-4 text-right">Outstanding</th>
                  <th className="p-4 text-right">Avg Payment Cycle</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border text-muted-foreground">
                {initialData.clientOutstanding.map((item, idx) => (
                  <tr key={idx} className="transition hover:bg-muted/40">
                    <td className="p-4 font-semibold text-foreground">
                      {item.client}
                    </td>
                    <td className="p-4 text-right font-medium text-emerald-600 tabular-nums dark:text-emerald-400">
                      ${item.billed.toLocaleString()}
                    </td>
                    <td className="p-4 text-right font-medium text-rose-600 tabular-nums dark:text-rose-400">
                      ${item.outstanding.toLocaleString()}
                    </td>
                    <td className="p-4 text-right tabular-nums">
                      {item.avgPaymentDays} days
                    </td>
                  </tr>
                ))}
                {initialData.clientOutstanding.length === 0 && (
                  <EmptyRow colSpan={4} text="No client ledger items to show." />
                )}
              </tbody>
            </table>
          )}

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
