"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, BarChart3, Download, Search, Users, Clock3, CircleCheck, ChevronLeft, ChevronRight, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { analyzeDeliveryReport, csvCell, entryStage, type Period } from "@/lib/reports/analytics";
import type { DeliveryReport } from "@/lib/reports/types";

const number = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });
const hours = (value: number) => `${number.format(value)}h`;
const dateLabel = (value: string) => new Date(value).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const stageColors = ["bg-success", "bg-primary", "bg-destructive", "bg-muted-foreground"];
const selectStyle = "h-10 min-w-0 rounded-lg border border-input bg-background px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring";
const panel = "rounded-xl border border-border bg-card";

function exportCSV(name: string, rows: (string | number)[][]) {
  const blob = new Blob(["\uFEFF", rows.map((row) => row.map(csvCell).join(",")).join("\r\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${name}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="py-10 text-center text-sm leading-6 text-muted-foreground">{children}</p>;
}

export default function DMReportsClient({ report }: { report: DeliveryReport }) {
  const [period, setPeriod] = useState<Period>("30");
  const [projectId, setProjectId] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [allocationPage, setAllocationPage] = useState(1);
  const reportData = useMemo(() => analyzeDeliveryReport(report, period, projectId), [report, period, projectId]);
  const { entries, allocations, total, billable, approvedBillable, stages, projects, weeks, expiring, teamSize, contributors, range } = reportData;
  const billablePercent = total > 0 ? Math.round(billable / total * 100) : 0;
  const filteredEntries = useMemo(() => entries.filter((entry) => `${entry.employeeName} ${entry.project} ${entry.activity} ${entryStage(entry)}`.toLowerCase().includes(search.toLowerCase().trim())), [entries, search]);
  const pageCount = Math.max(1, Math.ceil(filteredEntries.length / 10));
  const currentPage = Math.min(page, pageCount);
  const allocationPages = Math.max(1, Math.ceil(allocations.length / 8));
  const currentAllocationPage = Math.min(allocationPage, allocationPages);
  const peak = Math.max(1, ...weeks.map((week) => week.billable + week.nonBillable));
  const exportEntries = () => exportCSV(`delivery-hours-${range.start || "all"}-${range.end}`, [
    ["Employee", "Project", "Activity", "Date", "Hours", "Billing type", "Entry approval", "Timesheet status"],
    ...filteredEntries.map((e) => [e.employeeName, e.project, e.activity, e.date.slice(0, 10), e.hours, e.billingType, e.status, e.timesheetStatus]),
  ]);

  return <div className="space-y-6">
    <div className="flex flex-wrap items-end gap-3 rounded-xl border border-border bg-card p-4">
      <label className="flex min-w-40 flex-col gap-1.5 text-xs font-medium text-muted-foreground">Reporting period
        <select className={selectStyle} value={period} onChange={(event) => { setPeriod(event.target.value as Period); setPage(1); }}>
          <option value="30">Last 30 days</option><option value="90">Last 90 days</option><option value="month">This month</option><option value="all">All time</option>
        </select>
      </label>
      <label className="flex min-w-48 flex-1 flex-col gap-1.5 text-xs font-medium text-muted-foreground">Project
        <select className={selectStyle} value={projectId} onChange={(event) => { setProjectId(event.target.value); setPage(1); setAllocationPage(1); }}>
          <option value="">All managed projects</option>{report.projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}
        </select>
      </label>
      <div className="flex flex-wrap items-center gap-2">
        {(period !== "30" || projectId) && <Button variant="ghost" className="h-10" onClick={() => { setPeriod("30"); setProjectId(""); setPage(1); setAllocationPage(1); }}><RotateCcw />Reset</Button>}
        <Button className="h-10" onClick={exportEntries} disabled={!filteredEntries.length}><Download />Export hours</Button>
      </div>
      <p className="w-full text-xs text-muted-foreground" aria-live="polite">{range.start ? `${dateLabel(range.start)} – ${dateLabel(range.end)}, ${range.end.slice(0, 4)}` : `All recorded hours through ${dateLabel(range.end)}, ${range.end.slice(0, 4)}`} · {projects.length} managed project{projects.length === 1 ? "" : "s"} · Logged hours include drafts.</p>
    </div>

    {report.projects.length === 0 && <div className={`${panel} p-6`}><h2 className="font-semibold">Your reporting workspace is ready</h2><p className="mt-2 text-sm text-muted-foreground">Reports will appear when you are assigned as delivery manager to an active project.</p></div>}

    <dl className="grid grid-cols-2 gap-y-5 border-y border-border py-6 lg:grid-cols-4">
      {[
        { label: "Logged hours", value: hours(total), note: `${contributors} contributing employee${contributors === 1 ? "" : "s"}`, Icon: Clock3 },
        { label: "Billable share", value: total ? `${billablePercent}%` : "—", note: `${hours(billable)} of ${hours(total)} logged`, Icon: BarChart3 },
        { label: "Approved billable", value: hours(approvedBillable), note: "Entry approvals, before finance review", Icon: CircleCheck },
        { label: "Current team", value: number.format(teamSize), note: `${allocations.length} active project assignments`, Icon: Users },
      ].map(({ label, value, note, Icon }, index) => <div key={label} className={cn("px-4 sm:px-6", index > 0 && "lg:border-l lg:border-border", index % 2 === 1 && "border-l border-border")}>
        <dt className="flex items-center gap-2 text-sm text-muted-foreground"><Icon className="size-4 shrink-0" />{label}</dt>
        <dd className="mt-2 text-3xl font-semibold tracking-tight tabular-nums text-foreground">{value}</dd>
        <dd className="mt-1 text-xs leading-5 text-muted-foreground">{note}</dd>
      </div>)}
    </dl>

    <div className="grid gap-6 xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
      <section className={`${panel} min-w-0 p-5 sm:p-6`} aria-labelledby="hours-trend">
        <div className="flex flex-wrap justify-between gap-3"><div><h2 id="hours-trend" className="text-base font-semibold">Hours over time</h2><p className="mt-1 text-xs leading-5 text-muted-foreground">Weekly totals · most recent 8 weeks within the selected period</p></div><div className="flex gap-4 text-xs"><span className="flex items-center gap-1.5"><span className="size-2 rounded-sm bg-primary" />Billable</span><span className="flex items-center gap-1.5"><span className="size-2 rounded-sm bg-muted-foreground/50" />Non-billable</span></div></div>
        {total === 0 ? <Empty>No hours logged in this period. Select a wider date range to explore earlier activity.</Empty> : <div className="mt-6 flex h-52 items-end gap-2 border-b border-border sm:gap-4" role="img" aria-label={`Weekly logged hours. ${weeks.map((w) => `${dateLabel(w.date)}: ${hours(w.billable)} billable, ${hours(w.nonBillable)} non-billable`).join(". ")}`}>
          {weeks.map((week) => <div key={week.date} className="flex h-full min-w-0 flex-1 flex-col justify-end gap-2 text-center">
            <span className="text-[11px] font-medium tabular-nums text-foreground">{number.format(week.billable + week.nonBillable)}</span>
            <div className="mx-auto flex w-full max-w-12 flex-col justify-end overflow-hidden rounded-t-md" style={{ height: `${(week.billable + week.nonBillable) / peak * 145}px`, minHeight: week.billable + week.nonBillable === 0 ? 2 : 0 }}>
              {week.nonBillable > 0 && <div className="bg-muted-foreground/50" style={{ flex: week.nonBillable }} />}
              {week.billable > 0 && <div className="bg-primary" style={{ flex: week.billable }} />}
              {week.billable + week.nonBillable === 0 && <div className="h-0.5 bg-border" />}
            </div>
            <span className="pb-3 text-[10px] leading-4 text-muted-foreground sm:text-xs">{dateLabel(week.date)}</span>
          </div>)}
        </div>}
        <p className="mt-3 text-xs leading-5 text-muted-foreground">Weeks start Monday. Edge weeks include only days inside the reporting period.</p>
      </section>

      <section className={`${panel} p-5 sm:p-6`} aria-labelledby="approval-heading">
        <div className="flex items-center justify-between gap-3"><h2 id="approval-heading" className="text-base font-semibold">Approval breakdown</h2><Link href="/dashboard/approval-workspace/approvals" className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline focus-visible:outline focus-visible:outline-ring">Review queue<ArrowUpRight className="size-3.5" /></Link></div>
        <p className="mt-1 text-xs leading-5 text-muted-foreground">Logged hours grouped by submission and entry status</p>
        <div className="my-5 flex h-3 overflow-hidden rounded-full bg-muted" aria-hidden="true">{stages.map((stage, index) => <span key={stage.label} className={stageColors[index]} style={{ width: `${total ? stage.hours / total * 100 : 0}%` }} />)}</div>
        <dl className="space-y-4">{stages.map((stage, index) => <div key={stage.label} className="flex items-center justify-between gap-3 text-sm"><dt className="flex items-center gap-2"><span className={cn("size-2 rounded-full", stageColors[index])} />{stage.label}</dt><dd className="text-right tabular-nums"><span className="font-semibold">{hours(stage.hours)}</span><span className="ml-2 text-xs text-muted-foreground">{stage.count} entries</span></dd></div>)}</dl>
      </section>
    </div>

    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
      <section className={`${panel} min-w-0`} aria-labelledby="projects-heading">
        <div className="p-5 sm:p-6"><h2 id="projects-heading" className="text-base font-semibold">Project performance</h2><p className="mt-1 text-xs leading-5 text-muted-foreground">Compare logged effort, billing mix, and hours awaiting approval.</p></div>
        <div className="overflow-x-auto"><table className="w-full text-left text-sm"><caption className="sr-only">Performance of managed projects for the selected period</caption><thead className="border-y border-border bg-muted/40 text-xs text-muted-foreground"><tr>{["Project / current team", "Logged", "Billable", "Awaiting approval"].map((label) => <th key={label} scope="col" className="px-5 py-3 font-medium whitespace-nowrap">{label}</th>)}</tr></thead><tbody className="divide-y divide-border">{projects.map((project) => <tr key={project.id} className="hover:bg-muted/30"><td className="px-5 py-4"><Link className="font-medium text-foreground hover:text-primary hover:underline" href={`/dashboard/approval-workspace/projects/${project.id}`}>{project.name}</Link><p className="mt-1 text-xs text-muted-foreground">{project.members} team member{project.members === 1 ? "" : "s"}</p></td><td className="px-5 py-4 font-medium tabular-nums whitespace-nowrap">{hours(project.hours)}</td><td className="min-w-28 px-5 py-4"><span className="tabular-nums">{project.hours ? Math.round(project.billable / project.hours * 100) : 0}%</span><div className="mt-2 h-1 w-16 overflow-hidden rounded-full bg-muted"><div className="h-full bg-primary" style={{ width: `${project.hours ? project.billable / project.hours * 100 : 0}%` }} /></div></td><td className="px-5 py-4 tabular-nums">{hours(project.pending)}</td></tr>)}</tbody></table></div>
        {projects.length === 0 && <Empty>No managed projects to compare.</Empty>}
      </section>

      <section className={`${panel} p-5 sm:p-6`} aria-labelledby="billing-heading">
        <h2 id="billing-heading" className="text-base font-semibold">Billing & staffing signals</h2>
        <p className="mt-1 text-xs leading-5 text-muted-foreground">Useful follow-ups from your current report</p>
        <div className="mt-5 flex items-center gap-5">
          <svg viewBox="0 0 100 100" className="size-24 shrink-0 -rotate-90" role="img" aria-label={total ? `${billablePercent}% billable hours` : "No logged hours"}><circle cx="50" cy="50" r="40" fill="none" stroke="var(--muted)" strokeWidth="10" /><circle cx="50" cy="50" r="40" fill="none" stroke="var(--primary)" strokeWidth="10" strokeDasharray={`${billablePercent * 2.51327} 251.327`} /></svg>
          <dl className="space-y-3 text-sm"><div><dt className="text-muted-foreground">Billable</dt><dd className="font-semibold tabular-nums">{hours(billable)}</dd></div><div><dt className="text-muted-foreground">Non-billable</dt><dd className="font-semibold tabular-nums">{hours(total - billable)}</dd></div></dl>
        </div>
        <div className="mt-5 divide-y divide-border border-t border-border text-sm">
          <p className="py-4 leading-6"><strong className="tabular-nums">{hours(billable - approvedBillable)}</strong> billable hours are not yet approved.<span className="mt-1 block text-xs text-muted-foreground">Includes drafts, pending approvals, and corrections. Approval alone does not establish invoice readiness.</span></p>
          <p className="pt-4 leading-6"><strong>{expiring.length}</strong> current assignment{expiring.length === 1 ? " ends" : "s end"} in the next 30 days.<a href="#staffing" className="mt-1 flex items-center gap-1 text-xs font-medium text-primary hover:underline">Review staffing<ArrowUpRight className="size-3.5" /></a></p>
        </div>
      </section>
    </div>

    <section id="staffing" className={`${panel} scroll-mt-6`} aria-labelledby="staffing-heading">
      <div className="flex flex-wrap items-center justify-between gap-3 p-5 sm:p-6"><div><h2 id="staffing-heading" className="text-base font-semibold">Current staffing</h2><p className="mt-1 text-xs leading-5 text-muted-foreground">Active assignments as of {dateLabel(report.generatedAt)} · Project filter applies; reporting period does not.</p></div><Button variant="outline" disabled={!allocations.length} onClick={() => exportCSV(`staffing-${range.end}`, [["Employee", "Project", "Role", "Allocation %", "Start", "End"], ...allocations.map((a) => [a.employeeName, a.project, a.role, a.allocationPercentage, a.startDate.slice(0, 10), a.endDate?.slice(0, 10) || "Ongoing"])])}><Download />Export staffing</Button></div>
      <div className="overflow-x-auto"><table className="w-full text-left text-sm"><caption className="sr-only">Current project staffing assignments</caption><thead className="border-y border-border bg-muted/40 text-xs text-muted-foreground"><tr>{["Employee", "Project", "Role", "Allocation", "Assignment ends"].map((label) => <th scope="col" key={label} className="px-5 py-3 font-medium whitespace-nowrap">{label}</th>)}</tr></thead><tbody className="divide-y divide-border">{allocations.slice((currentAllocationPage - 1) * 8, currentAllocationPage * 8).map((a) => <tr key={a.id} className="hover:bg-muted/30"><td className="px-5 py-4 font-medium whitespace-nowrap">{a.employeeName}</td><td className="px-5 py-4">{a.project}</td><td className="px-5 py-4 text-muted-foreground">{a.role}</td><td className="px-5 py-4 tabular-nums">{number.format(a.allocationPercentage)}%</td><td className="px-5 py-4 whitespace-nowrap">{a.endDate ? dateLabel(a.endDate) + ", " + a.endDate.slice(0, 4) : "Ongoing"}{expiring.some((item) => item.id === a.id) && <span className="ml-2 rounded-md bg-warning/15 px-2 py-1 text-xs text-foreground">Ends soon</span>}</td></tr>)}</tbody></table></div>
      {!allocations.length && <Empty>No current assignments for this project selection.</Empty>}
      {allocationPages > 1 && <div className="flex items-center justify-end gap-3 border-t border-border p-4 text-xs text-muted-foreground"><span>Page {currentAllocationPage} of {allocationPages}</span><Button variant="outline" size="icon" aria-label="Previous staffing page" disabled={currentAllocationPage === 1} onClick={() => setAllocationPage(currentAllocationPage - 1)}><ChevronLeft /></Button><Button variant="outline" size="icon" aria-label="Next staffing page" disabled={currentAllocationPage === allocationPages} onClick={() => setAllocationPage(currentAllocationPage + 1)}><ChevronRight /></Button></div>}
    </section>

    <section className={`${panel} min-w-0`} aria-labelledby="entries-heading">
      <div className="flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6"><div><h2 id="entries-heading" className="text-base font-semibold">Timesheet detail</h2><p className="mt-1 text-xs text-muted-foreground">Trace the numbers to individual entries. Export includes all matching rows.</p></div><label className="relative block w-full sm:w-72"><span className="sr-only">Search timesheet entries</span><Search className="absolute left-3 top-3 size-4 text-muted-foreground" /><Input className="h-10 pl-9" placeholder="Employee, project, activity, status…" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} /></label></div>
      <div className="overflow-x-auto"><table className="w-full text-left text-sm"><caption className="sr-only">Individual timesheet entries for the selected report</caption><thead className="border-y border-border bg-muted/40 text-xs text-muted-foreground"><tr>{["Employee / activity", "Project", "Work date", "Billing", "Hours", "Status"].map((label) => <th key={label} scope="col" className="px-5 py-3 font-medium whitespace-nowrap">{label}</th>)}</tr></thead><tbody className="divide-y divide-border">{filteredEntries.slice((currentPage - 1) * 10, currentPage * 10).map((e) => <tr key={e.id} className="hover:bg-muted/30"><td className="px-5 py-4"><span className="font-medium">{e.employeeName}</span><p className="mt-1 text-xs text-muted-foreground">{e.activity}</p></td><td className="px-5 py-4">{e.project}</td><td className="px-5 py-4 whitespace-nowrap text-muted-foreground">{dateLabel(e.date)}, {e.date.slice(0, 4)}</td><td className="px-5 py-4 whitespace-nowrap">{e.billingType === "BILLABLE" ? "Billable" : "Non-billable"}</td><td className="px-5 py-4 font-medium tabular-nums">{hours(e.hours)}</td><td className="px-5 py-4"><span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md bg-muted px-2 py-1 text-xs"><span className={cn("size-1.5 rounded-full", stageColors[stages.findIndex((stage) => stage.label === entryStage(e))])} />{entryStage(e)}</span></td></tr>)}</tbody></table></div>
      {!filteredEntries.length && <Empty>{search ? "No entries match your search. Try another employee, project, or status." : "No timesheet entries in this period. Try All time or another project."}</Empty>}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border p-4 text-xs text-muted-foreground"><span aria-live="polite">{filteredEntries.length ? `${(currentPage - 1) * 10 + 1}–${Math.min(currentPage * 10, filteredEntries.length)} of ${filteredEntries.length} entries` : "0 entries"}</span><div className="flex items-center gap-3"><span>Page {currentPage} of {pageCount}</span><Button variant="outline" size="icon" aria-label="Previous entries page" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}><ChevronLeft /></Button><Button variant="outline" size="icon" aria-label="Next entries page" disabled={currentPage === pageCount} onClick={() => setPage(currentPage + 1)}><ChevronRight /></Button></div></div>
    </section>
  </div>;
}
