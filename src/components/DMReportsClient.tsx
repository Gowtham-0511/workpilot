"use client";

import React, { useState } from "react";
import { FileSpreadsheet, Clock, Users, BarChart3, Download } from "lucide-react";
import { cn } from "@/lib/utils";

const REPORTS = [
  {
    id: "timesheets" as const,
    title: "Weekly Timesheets",
    blurb: "Detailed log of entries, work items, and approval states.",
    Icon: Clock,
    fg: "text-amber-600 dark:text-amber-400",
    bg: "bg-amber-500/10",
    spine: "bg-amber-500",
  },
  {
    id: "allocations" as const,
    title: "Team Allocations",
    blurb: "Active project roles, percentages, and duration ranges.",
    Icon: Users,
    fg: "text-indigo-600 dark:text-indigo-400",
    bg: "bg-indigo-500/10",
    spine: "bg-indigo-500",
  },
  {
    id: "billing" as const,
    title: "Billable Hours Split",
    blurb: "Billable vs non-billable logs and invoice readiness.",
    Icon: BarChart3,
    fg: "text-emerald-600 dark:text-emerald-400",
    bg: "bg-emerald-500/10",
    spine: "bg-emerald-500",
  },
];

interface DMReportsClientProps {
  allocationsReport: any[];
  weeklyTimesheetSummary: any[];
  billableHours: number;
  nonBillableHours: number;
}

export default function DMReportsClient({
  allocationsReport,
  weeklyTimesheetSummary,
  billableHours,
  nonBillableHours
}: DMReportsClientProps) {
  const [activeReport, setActiveReport] = useState<"timesheets" | "allocations" | "billing">("timesheets");

  const totalHours = billableHours + nonBillableHours;
  const billablePercent = totalHours > 0 ? Math.round((billableHours / totalHours) * 100) : 0;

  const exportToCSV = (type: string) => {
    let headers: string[] = [];
    let rows: any[] = [];
    
    if (type === "allocations") {
      headers = ["Employee Name", "Project", "Role", "Allocation Percentage", "Start Date", "End Date"];
      rows = allocationsReport.map(a => [
        a.employeeName,
        a.project,
        a.role,
        `${a.allocationPercentage}%`,
        new Date(a.startDate).toLocaleDateString(),
        a.endDate ? new Date(a.endDate).toLocaleDateString() : "Ongoing"
      ]);
    } else if (type === "timesheets") {
      headers = ["Employee Name", "Project", "Activity", "Hours", "Date", "Billing Type", "Status"];
      rows = weeklyTimesheetSummary.map(e => [
        e.employeeName,
        e.project,
        e.activity,
        e.hours,
        new Date(e.date).toLocaleDateString(),
        e.billingType,
        e.status
      ]);
    } else {
      headers = ["Metric", "Value"];
      rows = [
        ["Total Logged Hours", totalHours],
        ["Billable Hours", billableHours],
        ["Non-Billable Hours", nonBillableHours],
        ["Billable Percentage", `${billablePercent}%`]
      ];
    }

    const csvContent = "data:text/csv;charset=utf-8," 
      + [headers.join(","), ...rows.map(e => e.join(","))].join("\n");
    
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `${type}_report_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const activeMeta = REPORTS.find((r) => r.id === activeReport) ?? REPORTS[0];

  return (
    <div className="space-y-5">
      {/* Report switcher */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {REPORTS.map((r) => {
          const Icon = r.Icon;
          const isActive = activeReport === r.id;
          return (
            <button
              key={r.id}
              type="button"
              aria-pressed={isActive}
              onClick={() => setActiveReport(r.id)}
              className={cn(
                "group relative overflow-hidden rounded-xl border bg-card p-5 text-left shadow-sm transition-colors hover:border-primary/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
                isActive ? "border-primary/50 ring-2 ring-ring/30" : "border-border"
              )}
            >
              <span className={cn("absolute inset-y-0 left-0 w-1", r.spine)} aria-hidden />
              <span className={cn("mb-3 flex size-9 items-center justify-center rounded-lg", r.bg)}>
                <Icon className={cn("size-5", r.fg)} />
              </span>
              <h3 className="font-display text-sm font-semibold text-foreground">{r.title}</h3>
              <p className="mt-1 text-[0.7rem] leading-relaxed text-muted-foreground">{r.blurb}</p>
            </button>
          );
        })}
      </div>

      {/* Report data + export */}
      <div className="space-y-5 rounded-xl border border-border bg-card p-6 shadow-sm">
        <div className="flex items-center justify-between border-b border-border pb-4">
          <h3 className="flex items-center gap-2 font-display text-base font-semibold text-foreground">
            <FileSpreadsheet className={cn("size-5", activeMeta.fg)} />
            {activeMeta.title}
          </h3>
          <button
            onClick={() => exportToCSV(activeReport)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-muted/40 px-3.5 py-1.5 text-xs font-semibold text-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
          >
            <Download className="size-3.5" />
            Export CSV
          </button>
        </div>

        {activeReport === "timesheets" && (
          <div className="overflow-x-auto">
            {weeklyTimesheetSummary.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted-foreground">
                No logged timesheet entries found.
              </p>
            ) : (
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-border font-clock text-[0.58rem] uppercase tracking-[0.1em] text-muted-foreground">
                    <th className="pb-3 pr-4 font-semibold">Employee</th>
                    <th className="px-4 pb-3 font-semibold">Project</th>
                    <th className="px-4 pb-3 font-semibold">Activity</th>
                    <th className="px-4 pb-3 font-semibold">Billing</th>
                    <th className="px-4 pb-3 font-semibold">Hours</th>
                    <th className="pb-3 pl-4 text-right font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border text-muted-foreground">
                  {weeklyTimesheetSummary.map((e, idx) => (
                    <tr key={idx} className="transition-colors hover:bg-muted/30">
                      <td className="py-3 pr-4 font-semibold text-foreground">{e.employeeName}</td>
                      <td className="px-4 py-3">{e.project}</td>
                      <td className="px-4 py-3">{e.activity}</td>
                      <td className="px-4 py-3">
                        <span
                          className={cn(
                            "inline-flex rounded border px-1.5 py-0.5 text-[0.6rem] font-semibold uppercase tracking-wide",
                            e.billingType === "BILLABLE"
                              ? "border-success/30 bg-success/10 text-success"
                              : "border-border bg-muted text-muted-foreground"
                          )}
                        >
                          {e.billingType}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-semibold tabular-nums text-foreground">{e.hours} hrs</td>
                      <td className="py-3 pl-4 text-right font-medium capitalize">
                        {e.status.toLowerCase()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {activeReport === "allocations" && (
          <div className="overflow-x-auto">
            {allocationsReport.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted-foreground">
                No active staff allocations found.
              </p>
            ) : (
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-border font-clock text-[0.58rem] uppercase tracking-[0.1em] text-muted-foreground">
                    <th className="pb-3 pr-4 font-semibold">Employee</th>
                    <th className="px-4 pb-3 font-semibold">Project</th>
                    <th className="px-4 pb-3 font-semibold">Role</th>
                    <th className="px-4 pb-3 font-semibold">Allocation</th>
                    <th className="px-4 pb-3 font-semibold">Start Date</th>
                    <th className="pb-3 pl-4 text-right font-semibold">End Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border text-muted-foreground">
                  {allocationsReport.map((a, idx) => (
                    <tr key={idx} className="transition-colors hover:bg-muted/30">
                      <td className="py-3 pr-4 font-semibold text-foreground">{a.employeeName}</td>
                      <td className="px-4 py-3">{a.project}</td>
                      <td className="px-4 py-3">{a.role}</td>
                      <td className="px-4 py-3 font-semibold tabular-nums text-foreground">
                        {a.allocationPercentage}%
                      </td>
                      <td className="px-4 py-3 tabular-nums">{new Date(a.startDate).toLocaleDateString()}</td>
                      <td className="py-3 pl-4 text-right tabular-nums">
                        {a.endDate ? new Date(a.endDate).toLocaleDateString() : "Ongoing"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {activeReport === "billing" && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-4 text-center sm:grid-cols-3">
              <div className="rounded-lg border border-border bg-muted/30 p-4">
                <span className="font-clock text-[0.56rem] uppercase tracking-[0.12em] text-muted-foreground">
                  Total Logged Hours
                </span>
                <span className="mt-1 block font-display text-2xl font-semibold tabular-nums text-foreground">
                  {totalHours} hrs
                </span>
              </div>
              <div className="rounded-lg border border-success/30 bg-success/10 p-4">
                <span className="font-clock text-[0.56rem] uppercase tracking-[0.12em] text-success/80">
                  Billable Hours
                </span>
                <span className="mt-1 block font-display text-2xl font-semibold tabular-nums text-success">
                  {billableHours} hrs
                </span>
              </div>
              <div className="rounded-lg border border-border bg-muted/30 p-4">
                <span className="font-clock text-[0.56rem] uppercase tracking-[0.12em] text-muted-foreground">
                  Non-Billable Hours
                </span>
                <span className="mt-1 block font-display text-2xl font-semibold tabular-nums text-muted-foreground">
                  {nonBillableHours} hrs
                </span>
              </div>
            </div>

            <div className="space-y-3 rounded-lg border border-border bg-muted/20 p-5">
              <h4 className="font-clock text-[0.58rem] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                Invoicing Readiness
              </h4>
              <div className="flex h-3.5 w-full overflow-hidden rounded-full bg-muted">
                <div className="h-full bg-success" style={{ width: `${billablePercent}%` }} />
                <div className="h-full bg-muted-foreground/30" style={{ width: `${100 - billablePercent}%` }} />
              </div>
              <div className="flex justify-between font-clock text-[0.56rem] font-medium uppercase tracking-[0.08em] text-muted-foreground">
                <span className="text-success">{billablePercent}% billable scope</span>
                <span>Target: 100% for T&amp;M client billing</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
