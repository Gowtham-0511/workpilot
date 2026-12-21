"use client";

import { weekEndDay } from "@/lib/timesheets/calendar";
import React, { useState } from "react";
import { withBasePath } from "@/lib/basePath";
import {
  CheckCircle2,
  XCircle,
  ChevronDown,
  ChevronUp,
  Filter,
  AlertCircle,
  Undo,
  MessageSquare,
  Clock,
  CalendarCheck,
  CalendarOff,
  BellRing,
  AlertTriangle,
  Loader2,
  Send,
  Check,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { sendDMOverdueReminder } from "@/actions/dm";

export interface OverdueTimesheetItem {
  id: string;
  employeeId: string;
  employeeName: string;
  email: string;
  designation: string;
  department: string;
  projects: string;
  weekStart: string;
  weekEnd: string;
  expectedHours: number;
  loggedHours: number;
  daysOverdue: number;
  status: string;
}

interface DMApprovalsClientProps {
  initialTimesheets: any[];
  initialOverdueTimesheets?: OverdueTimesheetItem[];
  projects: { id: string; name: string }[];
  employees: { id: string; displayName: string }[];
  approverId: string;
}

export default function DMApprovalsClient({
  initialTimesheets,
  initialOverdueTimesheets = [],
  projects,
  employees,
  approverId,
}: DMApprovalsClientProps) {
  const [activeTab, setActiveTab] = useState<"pending" | "overdue">("pending");
  const [timesheets, setTimesheets] = useState(initialTimesheets);
  const [overdueTimesheets, setOverdueTimesheets] = useState<OverdueTimesheetItem[]>(initialOverdueTimesheets);
  const [projectFilter, setProjectFilter] = useState("");
  const [employeeFilter, setEmployeeFilter] = useState("");
  const [expandedTimesheet, setExpandedTimesheet] = useState<string | null>(null);

  // Rejection modal state
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectingEntryId, setRejectingEntryId] = useState<string | null>(null);
  const [rejectionComment, setRejectionComment] = useState("");

  // Reminder state for overdue items
  const [remindedIds, setRemindedIds] = useState<Set<string>>(new Set());
  const [sendingReminderId, setSendingReminderId] = useState<string | null>(null);

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Filter logic on client-side
  const filteredPending = timesheets.filter((t) => {
    const matchesProj =
      !projectFilter ||
      t.tHeader.days.some((d: any) =>
        d.entries.some((e: any) => e.projectId === projectFilter)
      );
    const matchesEmp = !employeeFilter || t.employeeId === employeeFilter;
    return matchesProj && matchesEmp;
  });

  const filteredOverdue = overdueTimesheets.filter((o) => {
    const selectedProjName = projects.find((p) => p.id === projectFilter)?.name;
    const matchesProj = !projectFilter || (selectedProjName && o.projects.includes(selectedProjName));
    const matchesEmp = !employeeFilter || o.employeeId === employeeFilter;
    return matchesProj && matchesEmp;
  });

  const handleAction = async (
    timesheetId: string,
    action: "APPROVE" | "REJECT" | "RETURN",
    comments?: string,
    entryId?: string
  ) => {
    setLoading(true);
    setMessage(null);
    try {
      const res = await fetch(withBasePath(`/api/dm/approvals/${timesheetId}`), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, comments, entryId }),
      });

      const data = await res.json();
      if (!res.ok || data.error) {
        throw new Error(data.error || "Failed to process request");
      }

      setMessage({ type: "success", text: `Successfully processed timesheet action.` });

      if (entryId) {
        setTimesheets((prev) =>
          prev.map((t) => {
            if (t.id === timesheetId) {
              const updatedDays = t.tHeader.days.map((d: any) => ({
                ...d,
                entries: d.entries.map((e: any) =>
                  e.id === entryId
                    ? { ...e, approvalStatus: action === "APPROVE" ? "APPROVED" : "REJECTED" }
                    : e
                ),
              }));
              return {
                ...t,
                tHeader: { ...t.tHeader, days: updatedDays },
              };
            }
            return t;
          })
        );
      } else {
        setTimesheets((prev) => prev.filter((t) => t.id !== timesheetId));
      }
    } catch (err: any) {
      setMessage({ type: "error", text: err.message });
    } finally {
      setLoading(false);
      setRejectingId(null);
      setRejectingEntryId(null);
      setRejectionComment("");
    }
  };

  const handleBulkApprove = async () => {
    setLoading(true);
    setMessage(null);
    let successCount = 0;
    try {
      for (const t of filteredPending) {
        const res = await fetch(withBasePath(`/api/dm/approvals/${t.id}`), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "APPROVE" }),
        });
        if (res.ok) successCount++;
      }
      setMessage({ type: "success", text: `Successfully approved ${successCount} timesheets.` });
      const approvedIds = filteredPending.map((t) => t.id);
      setTimesheets((prev) => prev.filter((t) => !approvedIds.includes(t.id)));
    } catch (err: any) {
      setMessage({ type: "error", text: err.message });
    } finally {
      setLoading(false);
    }
  };

  const handleSendReminder = async (item: OverdueTimesheetItem) => {
    setSendingReminderId(item.id);
    try {
      const res = await sendDMOverdueReminder({
        employeeId: item.employeeId,
        timesheetId: item.id,
        weekEndingDate: item.weekEnd,
        dmId: approverId,
      });

      if (res.success) {
        setRemindedIds((prev) => new Set([...prev, item.id]));
        setMessage({
          type: "success",
          text: `Reminder notification sent to ${item.employeeName}.`,
        });
      } else {
        setMessage({ type: "error", text: res.error || "Failed to send reminder notification." });
      }
    } catch (err: any) {
      setMessage({ type: "error", text: err.message || "Failed to send reminder." });
    } finally {
      setSendingReminderId(null);
    }
  };

  const handleSendAllReminders = async () => {
    setLoading(true);
    setMessage(null);
    let count = 0;
    try {
      for (const item of filteredOverdue) {
        if (!remindedIds.has(item.id)) {
          const res = await sendDMOverdueReminder({
            employeeId: item.employeeId,
            timesheetId: item.id,
            weekEndingDate: item.weekEnd,
            dmId: approverId,
          });
          if (res.success) {
            count++;
            setRemindedIds((prev) => new Set([...prev, item.id]));
          }
        }
      }
      setMessage({
        type: "success",
        text: `Successfully sent reminders to ${count} team member${count !== 1 ? "s" : ""}.`,
      });
    } catch (err: any) {
      setMessage({ type: "error", text: err.message || "Failed to send reminders." });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Cockpit Tabs */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-border pb-4">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setActiveTab("pending")}
            className={cn(
              "group inline-flex items-center gap-2.5 rounded-2xl border px-4 py-2.5 font-clock text-xs font-semibold uppercase tracking-wider transition-all",
              activeTab === "pending"
                ? "border-primary bg-primary/10 text-primary shadow-sm ring-1 ring-primary/20"
                : "border-border bg-card text-muted-foreground hover:border-border hover:bg-muted/30 hover:text-foreground"
            )}
          >
            <Clock className="size-4" />
            <span>Pending Approvals</span>
            <span
              className={cn(
                "rounded-full px-2 py-0.5 text-[0.62rem] font-bold tabular-nums",
                timesheets.length > 0
                  ? "bg-warning/20 text-warning"
                  : "bg-muted text-muted-foreground"
              )}
            >
              {timesheets.length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab("overdue")}
            className={cn(
              "group inline-flex items-center gap-2.5 rounded-2xl border px-4 py-2.5 font-clock text-xs font-semibold uppercase tracking-wider transition-all",
              activeTab === "overdue"
                ? "border-destructive bg-destructive/10 text-destructive shadow-sm ring-1 ring-destructive/20"
                : "border-border bg-card text-muted-foreground hover:border-border hover:bg-muted/30 hover:text-foreground"
            )}
          >
            <AlertTriangle className="size-4" />
            <span>Overdue Timesheets</span>
            <span
              className={cn(
                "rounded-full px-2 py-0.5 text-[0.62rem] font-bold tabular-nums",
                overdueTimesheets.length > 0
                  ? "bg-destructive/20 text-destructive"
                  : "bg-muted text-muted-foreground"
              )}
            >
              {overdueTimesheets.length}
            </span>
          </button>
        </div>

        {/* Global Action Button */}
        <div>
          {activeTab === "pending" && filteredPending.length > 0 && (
            <button
              onClick={handleBulkApprove}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground shadow-sm transition-all hover:bg-primary/90 active:scale-[0.98] disabled:opacity-50"
            >
              <CheckCircle2 className="size-4" />
              <span>Approve All ({filteredPending.length})</span>
            </button>
          )}

          {activeTab === "overdue" && filteredOverdue.length > 0 && (
            <button
              onClick={handleSendAllReminders}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-2 font-clock text-xs font-semibold uppercase tracking-wider text-destructive transition-all hover:bg-destructive hover:text-destructive-foreground active:scale-[0.98] disabled:opacity-50"
            >
              <BellRing className="size-4" />
              <span>Remind All ({filteredOverdue.length})</span>
            </button>
          )}
        </div>
      </div>

      {/* Filter Row */}
      <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5 font-clock text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            <Filter className="size-3.5 text-primary" />
            <span>Filter By:</span>
          </div>

          <select
            aria-label="Filter by project"
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            className="rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring/40"
          >
            <option value="">All Managed Projects</option>
            {projects.map((proj) => (
              <option key={proj.id} value={proj.id}>
                {proj.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by employee"
            value={employeeFilter}
            onChange={(e) => setEmployeeFilter(e.target.value)}
            className="rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring/40"
          >
            <option value="">All Team Members</option>
            {employees.map((emp) => (
              <option key={emp.id} value={emp.id}>
                {emp.displayName}
              </option>
            ))}
          </select>

          {(projectFilter || employeeFilter) && (
            <button
              onClick={() => {
                setProjectFilter("");
                setEmployeeFilter("");
              }}
              className="inline-flex items-center gap-1 font-clock text-[0.68rem] text-muted-foreground hover:text-foreground"
            >
              <Undo className="size-3" />
              <span>Reset</span>
            </button>
          )}
        </div>

        <div className="font-clock text-xs text-muted-foreground">
          Showing{" "}
          <span className="font-bold text-foreground">
            {activeTab === "pending" ? filteredPending.length : filteredOverdue.length}
          </span>{" "}
          items
        </div>
      </div>

      {/* Notifications / Alerts */}
      {message && (
        <div
          role="status"
          aria-live="polite"
          className={cn(
            "flex items-center gap-2.5 rounded-2xl border p-4 text-xs font-medium animate-in fade-in duration-200",
            message.type === "success"
              ? "border-success/30 bg-success/10 text-success"
              : "border-destructive/30 bg-destructive/10 text-destructive"
          )}
        >
          <AlertCircle className="size-4 shrink-0" />
          <span>{message.text}</span>
        </div>
      )}

      {/* TAB 1: PENDING APPROVALS LIST */}
      {activeTab === "pending" && (
        <div className="space-y-4">
          {filteredPending.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 rounded-3xl border border-dashed border-border bg-card p-14 text-center shadow-sm">
              <div className="flex size-14 items-center justify-center rounded-2xl bg-success/10 text-success">
                <CheckCircle2 className="size-7" />
              </div>
              <h3 className="font-display text-base font-bold text-foreground">
                No Pending Timesheet Approvals
              </h3>
              <p className="max-w-sm text-xs text-muted-foreground">
                All submitted timesheets for your assigned projects have been reviewed and approved.
              </p>
            </div>
          ) : (
            filteredPending.map((t) => {
              const isExpanded = expandedTimesheet === t.id;
              return (
                <div
                  key={t.id}
                  className="group overflow-hidden rounded-3xl border border-border bg-card p-5 shadow-sm transition-all duration-200 hover:border-primary/40 hover:shadow-md"
                >
                  <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div className="flex items-start gap-3.5">
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-primary/10 font-clock text-xs font-bold text-primary ring-1 ring-inset ring-primary/20">
                        {t.employeeName.slice(0, 2).toUpperCase()}
                      </span>
                      <div className="min-w-0">
                        <span className="block truncate text-sm font-bold text-foreground">
                          {t.employeeName}
                        </span>
                        <span className="block text-xs font-medium text-primary">
                          {t.designation}
                        </span>
                        <span className="mt-1 inline-block rounded-md bg-muted/40 px-2 py-0.5 font-clock text-[0.62rem] font-semibold text-muted-foreground">
                          Projects: {t.projects}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-5 sm:justify-end">
                      <div className="text-right">
                        <span className="block font-display text-base font-bold tabular-nums text-foreground">
                          {t.totalHours} hrs
                        </span>
                        <span className="block font-clock text-[0.56rem] uppercase tracking-[0.14em] text-muted-foreground">
                          Week ending {weekEndDay(t.weekEnd).toLocaleDateString()}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleAction(t.id, "APPROVE")}
                          disabled={loading}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-success/30 bg-success/10 px-3.5 py-2 font-clock text-xs font-bold uppercase tracking-wider text-success transition-all hover:bg-success hover:text-success-foreground disabled:opacity-50"
                          title="Approve entire week"
                        >
                          <CheckCircle2 className="size-3.5" />
                          <span>Approve</span>
                        </button>

                        <button
                          onClick={() => {
                            setRejectingId(t.id);
                            setRejectingEntryId(null);
                          }}
                          disabled={loading}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-2 font-clock text-xs font-bold uppercase tracking-wider text-destructive transition-all hover:bg-destructive hover:text-destructive-foreground disabled:opacity-50"
                          title="Reject entire week"
                        >
                          <XCircle className="size-3.5" />
                          <span>Reject</span>
                        </button>

                        <button
                          onClick={() => setExpandedTimesheet(isExpanded ? null : t.id)}
                          className="rounded-xl border border-border p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                          title="View day-by-day entry breakdown"
                        >
                          {isExpanded ? (
                            <ChevronUp className="size-4" />
                          ) : (
                            <ChevronDown className="size-4" />
                          )}
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Expanded Daily Breakdown */}
                  {isExpanded && (
                    <div className="mt-4 border-t border-border/80 pt-4 space-y-3 animate-in fade-in duration-150">
                      <h4 className="font-clock text-[0.62rem] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                        Day-by-Day Activity Entries
                      </h4>
                      <div className="grid grid-cols-1 gap-2.5">
                        {t.tHeader.days.map((day: any) =>
                          day.entries.map((entry: any) => (
                            <div
                              key={entry.id}
                              className="flex flex-col justify-between gap-3 rounded-2xl border border-border/60 bg-background/50 p-3.5 text-xs sm:flex-row sm:items-center"
                            >
                              <div className="min-w-0 space-y-0.5">
                                <div className="flex items-center gap-2">
                                  <span className="font-clock text-[0.68rem] font-bold text-foreground">
                                    {new Date(day.workDate).toLocaleDateString(undefined, {
                                      weekday: "short",
                                      month: "short",
                                      day: "numeric",
                                    })}
                                  </span>
                                  <span className="rounded bg-primary/10 px-1.5 py-0.2 font-clock text-[0.58rem] font-semibold text-primary uppercase">
                                    {entry.project?.name || "Project"}
                                  </span>
                                </div>
                                <p className="whitespace-pre-line text-muted-foreground text-[0.74rem]">
                                  {entry.description || entry.projectActivity?.name || "No description"}
                                </p>
                              </div>

                              <div className="flex items-center justify-between gap-4 sm:justify-end">
                                <span className="font-clock font-bold tabular-nums text-foreground">
                                  {entry.hours} hrs
                                </span>
                                <div className="flex items-center gap-1.5">
                                  <button
                                    onClick={() => handleAction(t.id, "APPROVE", undefined, entry.id)}
                                    disabled={loading}
                                    className="rounded-lg bg-success/10 p-1 text-success transition-colors hover:bg-success hover:text-success-foreground disabled:opacity-50"
                                    title="Approve entry"
                                  >
                                    <CheckCircle2 className="size-3.5" />
                                  </button>
                                  <button
                                    onClick={() => {
                                      setRejectingId(t.id);
                                      setRejectingEntryId(entry.id);
                                    }}
                                    disabled={loading}
                                    className="rounded-lg bg-destructive/10 p-1 text-destructive transition-colors hover:bg-destructive hover:text-destructive-foreground disabled:opacity-50"
                                    title="Reject entry"
                                  >
                                    <XCircle className="size-3.5" />
                                  </button>
                                </div>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB 2: OVERDUE TIMESHEETS LIST */}
      {activeTab === "overdue" && (
        <div className="space-y-4">
          {filteredOverdue.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 rounded-3xl border border-dashed border-border bg-card p-14 text-center shadow-sm">
              <div className="flex size-14 items-center justify-center rounded-2xl bg-success/10 text-success">
                <CheckCircle2 className="size-7" />
              </div>
              <h3 className="font-display text-base font-bold text-foreground">
                Zero Overdue Timesheets
              </h3>
              <p className="max-w-sm text-xs text-muted-foreground">
                All team members allocated to your projects have submitted their timesheets on schedule.
              </p>
            </div>
          ) : (
            filteredOverdue.map((item) => {
              const isReminded = remindedIds.has(item.id);
              const isSending = sendingReminderId === item.id;
              return (
                <div
                  key={item.id}
                  className="group flex flex-col justify-between gap-4 rounded-3xl border border-destructive/30 bg-card p-5 shadow-sm transition-all duration-200 hover:border-destructive/60 hover:shadow-md sm:flex-row sm:items-center"
                >
                  <div className="flex items-start gap-3.5">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-destructive/15 font-clock text-xs font-bold text-destructive ring-1 ring-inset ring-destructive/30">
                      {item.employeeName.slice(0, 2).toUpperCase()}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-sm font-bold text-foreground">
                          {item.employeeName}
                        </span>
                        <span className="rounded-full border border-destructive/30 bg-destructive/10 px-2 py-0.5 font-clock text-[0.58rem] font-bold uppercase tracking-wider text-destructive">
                          {item.daysOverdue} Days Overdue
                        </span>
                      </div>
                      <span className="block text-xs font-medium text-muted-foreground">
                        {item.designation} · {item.department}
                      </span>
                      <span className="mt-1 inline-block rounded-md bg-muted/40 px-2 py-0.5 font-clock text-[0.62rem] font-semibold text-muted-foreground">
                        Allocated: {item.projects}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-5 sm:justify-end">
                    <div className="text-right">
                      <span className="block font-display text-sm font-bold tabular-nums text-foreground">
                        {item.loggedHours} / {item.expectedHours} hrs logged
                      </span>
                      <span className="block font-clock text-[0.56rem] uppercase tracking-[0.14em] text-muted-foreground">
                        Target week: {weekEndDay(item.weekEnd).toLocaleDateString()}
                      </span>
                    </div>

                    <div>
                      {isReminded ? (
                        <div className="inline-flex items-center gap-1.5 rounded-xl border border-success/30 bg-success/10 px-3 py-2 font-clock text-xs font-bold uppercase tracking-wider text-success">
                          <Check className="size-3.5" />
                          <span>Reminder Sent</span>
                        </div>
                      ) : (
                        <button
                          onClick={() => handleSendReminder(item)}
                          disabled={isSending || loading}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-destructive px-3.5 py-2 font-clock text-xs font-bold uppercase tracking-wider text-destructive-foreground shadow-sm transition-all hover:bg-destructive/90 active:scale-[0.98] disabled:opacity-50"
                        >
                          {isSending ? (
                            <Loader2 className="size-3.5 animate-spin" />
                          ) : (
                            <Send className="size-3.5" />
                          )}
                          <span>Send Reminder</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Rejection Modal */}
      {rejectingId !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="rejection-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
        >
          <div className="animate-in zoom-in-95 w-full max-w-md space-y-4 rounded-3xl border border-border bg-card p-6 shadow-2xl duration-150">
            <div className="flex items-start gap-3">
              <MessageSquare className="mt-0.5 size-5 shrink-0 text-destructive" />
              <div>
                <h3 id="rejection-title" className="font-display text-base font-bold text-foreground">
                  Rejection Comment
                </h3>
                <p className="text-xs text-muted-foreground">
                  Provide feedback to the employee on why this timesheet / entry is rejected.
                </p>
              </div>
            </div>

            <textarea
              value={rejectionComment}
              onChange={(e) => setRejectionComment(e.target.value)}
              placeholder="Timesheet entries do not match sprint tickets or deliverables..."
              rows={4}
              autoFocus
              className="w-full resize-none rounded-2xl border border-border bg-background p-3.5 text-xs text-foreground transition-colors placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring/40"
            />

            <div className="flex justify-end gap-3 pt-1">
              <button
                onClick={() => {
                  setRejectingId(null);
                  setRejectingEntryId(null);
                  setRejectionComment("");
                }}
                disabled={loading}
                className="rounded-xl border border-border bg-muted/40 px-4 py-2 text-xs font-semibold text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={() =>
                  handleAction(rejectingId, "REJECT", rejectionComment, rejectingEntryId || undefined)
                }
                disabled={loading || !rejectionComment.trim()}
                className="rounded-xl bg-destructive px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-destructive/90 disabled:opacity-50"
              >
                Submit Rejection
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
