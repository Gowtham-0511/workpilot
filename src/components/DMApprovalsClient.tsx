"use client";

import React, { useState } from "react";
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
} from "lucide-react";
import { cn } from "@/lib/utils";

interface DMApprovalsClientProps {
  initialTimesheets: any[];
  projects: { id: string; name: string }[];
  employees: { id: string; displayName: string }[];
  approverId: string;
}

export default function DMApprovalsClient({
  initialTimesheets,
  projects,
  employees,
  approverId
}: DMApprovalsClientProps) {
  const [timesheets, setTimesheets] = useState(initialTimesheets);
  const [projectFilter, setProjectFilter] = useState("");
  const [employeeFilter, setEmployeeFilter] = useState("");
  const [expandedTimesheet, setExpandedTimesheet] = useState<string | null>(null);
  
  // Rejection modal state
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectingEntryId, setRejectingEntryId] = useState<string | null>(null);
  const [rejectionComment, setRejectionComment] = useState("");
  
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Filter logic on client-side for smooth experience
  const filteredTimesheets = timesheets.filter(t => {
    // Project filter (matches if the project name matches or is included in the list of projects)
    const matchesProj = !projectFilter || t.tHeader.days.some((d: any) => 
      d.entries.some((e: any) => e.projectId === projectFilter)
    );
    const matchesEmp = !employeeFilter || t.employeeId === employeeFilter;
    return matchesProj && matchesEmp;
  });

  const handleAction = async (timesheetId: string, action: "APPROVE" | "REJECT" | "RETURN", comments?: string, entryId?: string) => {
    setLoading(true);
    setMessage(null);
    try {
      const res = await fetch(`/api/dm/approvals/${timesheetId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, comments, entryId }),
      });

      const data = await res.json();
      if (!res.ok || data.error) {
        throw new Error(data.error || "Failed to process request");
      }

      setMessage({ type: "success", text: `Successfully processed timesheet action.` });
      
      // Update local state by removing/updating timesheet
      if (entryId) {
        // If it was a specific entry, refetch or just remove the entry from state
        setTimesheets(prev => prev.map(t => {
          if (t.id === timesheetId) {
            const updatedDays = t.tHeader.days.map((d: any) => ({
              ...d,
              entries: d.entries.map((e: any) => e.id === entryId ? { ...e, approvalStatus: action === "APPROVE" ? "APPROVED" : "REJECTED" } : e)
            }));
            return {
              ...t,
              tHeader: { ...t.tHeader, days: updatedDays }
            };
          }
          return t;
        }));
      } else {
        // Entire timesheet processed, remove it from list
        setTimesheets(prev => prev.filter(t => t.id !== timesheetId));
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
      for (const t of filteredTimesheets) {
        const res = await fetch(`/api/dm/approvals/${t.id}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "APPROVE" }),
        });
        if (res.ok) successCount++;
      }
      setMessage({ type: "success", text: `Successfully approved ${successCount} timesheets.` });
      // Remove approved timesheets from local state
      const approvedIds = filteredTimesheets.map(t => t.id);
      setTimesheets(prev => prev.filter(t => !approvedIds.includes(t.id)));
    } catch (err: any) {
      setMessage({ type: "error", text: err.message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Filters and bulk actions */}
      <div className="flex flex-col gap-4 rounded-xl border border-border bg-card p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 text-sm">
            <Filter className="size-4 text-primary" />
            <span className="font-medium text-foreground">Filters</span>
          </div>

          {/* Project filter */}
          <select
            aria-label="Filter by project"
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            className="rounded-lg border border-border bg-background px-3 py-2 text-xs font-medium text-foreground transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring/40"
          >
            <option value="">All Projects</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          {/* Employee filter */}
          <select
            aria-label="Filter by employee"
            value={employeeFilter}
            onChange={(e) => setEmployeeFilter(e.target.value)}
            className="rounded-lg border border-border bg-background px-3 py-2 text-xs font-medium text-foreground transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring/40"
          >
            <option value="">All Employees</option>
            {employees.map((emp) => (
              <option key={emp.id} value={emp.id}>
                {emp.displayName}
              </option>
            ))}
          </select>
        </div>

        {filteredTimesheets.length > 0 && (
          <button
            onClick={handleBulkApprove}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2.5 text-xs font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 active:scale-[0.98] disabled:opacity-50"
          >
            <CheckCircle2 className="size-4" />
            Approve All ({filteredTimesheets.length})
          </button>
        )}
      </div>

      {/* Message notifications */}
      {message && (
        <div
          role="status"
          aria-live="polite"
          className={cn(
            "flex items-center gap-2.5 rounded-lg border p-4 text-xs font-medium",
            message.type === "success"
              ? "border-success/30 bg-success/10 text-success"
              : "border-destructive/30 bg-destructive/10 text-destructive"
          )}
        >
          <AlertCircle className="size-4 shrink-0" />
          <span>{message.text}</span>
        </div>
      )}

      {/* Timesheets list */}
      <div className="space-y-4">
        {filteredTimesheets.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-border bg-card p-12 text-center shadow-sm">
            <div className="flex size-12 items-center justify-center rounded-full bg-success/10">
              <CheckCircle2 className="size-6 text-success" />
            </div>
            <h3 className="font-display text-base font-semibold text-foreground">
              No pending timesheet approvals
            </h3>
            <p className="text-sm text-muted-foreground">
              All resource hours have been processed successfully.
            </p>
          </div>
        ) : (
          filteredTimesheets.map((t) => {
            const isExpanded = expandedTimesheet === t.id;
            return (
              <div
                key={t.id}
                className="overflow-hidden rounded-xl border border-border bg-card shadow-sm transition-colors hover:border-primary/30"
              >
                {/* Header row */}
                <div className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
                  <div className="flex items-start gap-3">
                    <div className="flex size-10 items-center justify-center rounded-full border border-border bg-muted font-display text-sm font-semibold text-foreground">
                      {t.employeeName.charAt(0)}
                    </div>
                    <div className="min-w-0">
                      <span className="block text-sm font-semibold text-foreground">
                        {t.employeeName}
                      </span>
                      <span className="block text-xs text-muted-foreground">{t.designation}</span>
                      <span className="mt-1 inline-block w-max rounded-md bg-muted px-2 py-0.5 text-[0.62rem] font-medium text-muted-foreground">
                        Projects: {t.projects}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-6 sm:justify-end">
                    <div className="text-right">
                      <span className="block font-display text-sm font-semibold tabular-nums text-foreground">
                        {t.totalHours} hrs
                      </span>
                      <span className="block font-clock text-[0.56rem] uppercase tracking-[0.12em] text-muted-foreground">
                        Week ending {new Date(t.weekEnd).toLocaleDateString()}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleAction(t.id, "APPROVE")}
                        disabled={loading}
                        className="rounded-lg border border-success/30 bg-success/10 p-2 text-success transition-colors hover:bg-success/20 active:scale-95 disabled:opacity-50"
                        title="Approve entire week"
                        aria-label="Approve entire week"
                      >
                        <CheckCircle2 className="size-4" />
                      </button>
                      <button
                        onClick={() => {
                          setRejectingId(t.id);
                          setRejectingEntryId(null);
                        }}
                        disabled={loading}
                        className="rounded-lg border border-destructive/30 bg-destructive/10 p-2 text-destructive transition-colors hover:bg-destructive/20 active:scale-95 disabled:opacity-50"
                        title="Reject entire week"
                        aria-label="Reject entire week"
                      >
                        <XCircle className="size-4" />
                      </button>
                      <button
                        onClick={() => handleAction(t.id, "RETURN")}
                        disabled={loading}
                        className="rounded-lg border border-border bg-muted p-2 text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground active:scale-95 disabled:opacity-50"
                        title="Return to employee"
                        aria-label="Return to employee"
                      >
                        <Undo className="size-4" />
                      </button>
                      <button
                        onClick={() => setExpandedTimesheet(isExpanded ? null : t.id)}
                        className="rounded-lg border border-border bg-muted/40 p-2 text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
                        aria-expanded={isExpanded}
                        aria-label={isExpanded ? "Collapse details" : "Expand details"}
                      >
                        {isExpanded ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Day/entry breakdown */}
                {isExpanded && (
                  <div className="animate-in slide-in-from-top-2 space-y-4 border-t border-border bg-muted/20 px-5 py-4 duration-150">
                    <h4 className="font-clock text-[0.62rem] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                      Timesheet Log Details
                    </h4>
                    <div className="space-y-3">
                      {t.tHeader.days
                        .slice()
                        .sort((a: any, b: any) => new Date(a.workDate).getTime() - new Date(b.workDate).getTime())
                        .map((day: any) => (
                          <div
                            key={day.id}
                            className="space-y-2 rounded-lg border border-border bg-card p-3.5"
                          >
                            <div className="flex items-center justify-between border-b border-border pb-1.5 text-xs font-semibold">
                              <span className="text-foreground">
                                {new Date(day.workDate).toLocaleDateString(undefined, {
                                  weekday: "long",
                                  month: "short",
                                  day: "numeric",
                                })}
                              </span>
                              <span className="flex items-center gap-1 text-muted-foreground">
                                <Clock className="size-3.5" />
                                {day.loggedHours} hrs logged
                              </span>
                            </div>

                            {day.isHoliday && (
                              <span className="flex items-center gap-1.5 text-xs font-medium text-primary">
                                <CalendarOff className="size-3.5" />
                                Public Holiday: {day.holidayName}
                              </span>
                            )}
                            {day.isLeave && (
                              <span className="flex items-center gap-1.5 text-xs font-medium text-warning">
                                <CalendarCheck className="size-3.5" />
                                Approved Leave
                              </span>
                            )}

                            <div className="space-y-2">
                              {day.entries.map((entry: any) => (
                                <div
                                  key={entry.id}
                                  className="flex flex-col justify-between gap-2 rounded-lg border border-border bg-muted/30 p-2.5 sm:flex-row sm:items-center"
                                >
                                  <div className="min-w-0 space-y-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <span className="rounded border border-border bg-card px-1.5 py-0.5 text-xs font-medium text-foreground">
                                        {entry.project?.name || "Bench"}
                                      </span>
                                      <span className="text-xs font-medium text-muted-foreground">
                                        {entry.activityType.name}
                                      </span>
                                    </div>
                                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                                      {[entry.workLocation, `${entry.shift} Shift`, entry.category].map(
                                        (tag: string, i: number) => (
                                          <span
                                            key={i}
                                            className="rounded border border-border bg-card px-1.5 py-0.5 text-[0.62rem] font-medium text-muted-foreground"
                                          >
                                            {tag}
                                          </span>
                                        )
                                      )}
                                    </div>
                                    {entry.description && (
                                      <p className="mt-1 text-[0.7rem] text-muted-foreground">
                                        {entry.description}
                                      </p>
                                    )}
                                  </div>
                                  <div className="flex items-center gap-4">
                                    <span className="text-xs font-semibold tabular-nums text-foreground">
                                      {entry.hours} hrs
                                    </span>
                                    <div className="flex gap-1.5">
                                      <button
                                        onClick={() => handleAction(t.id, "APPROVE", undefined, entry.id)}
                                        disabled={loading}
                                        className="rounded bg-success/10 p-1 text-success transition-colors hover:bg-success/20 disabled:opacity-50"
                                        title="Approve entry"
                                        aria-label="Approve entry"
                                      >
                                        <CheckCircle2 className="size-3.5" />
                                      </button>
                                      <button
                                        onClick={() => {
                                          setRejectingId(t.id);
                                          setRejectingEntryId(entry.id);
                                        }}
                                        disabled={loading}
                                        className="rounded bg-destructive/10 p-1 text-destructive transition-colors hover:bg-destructive/20 disabled:opacity-50"
                                        title="Reject entry"
                                        aria-label="Reject entry"
                                      >
                                        <XCircle className="size-3.5" />
                                      </button>
                                    </div>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Rejection comment modal */}
      {rejectingId !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="rejection-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
        >
          <div className="animate-in zoom-in-95 w-full max-w-md space-y-4 rounded-xl border border-border bg-card p-6 shadow-2xl duration-150">
            <div className="flex items-start gap-3">
              <MessageSquare className="mt-0.5 size-5 shrink-0 text-destructive" />
              <div>
                <h3 id="rejection-title" className="font-display text-base font-semibold text-foreground">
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
              placeholder="Timesheet entries do not match sprint tickets..."
              rows={4}
              autoFocus
              className="w-full rounded-lg border border-border bg-background p-3 text-xs text-foreground transition-colors placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring/40"
            />

            <div className="flex justify-end gap-3 pt-1">
              <button
                onClick={() => {
                  setRejectingId(null);
                  setRejectingEntryId(null);
                  setRejectionComment("");
                }}
                disabled={loading}
                className="rounded-lg border border-border bg-muted/40 px-4 py-2 text-xs font-semibold text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={() => handleAction(rejectingId, "REJECT", rejectionComment, rejectingEntryId || undefined)}
                disabled={loading || !rejectionComment.trim()}
                className="rounded-lg bg-destructive px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-destructive/90 disabled:opacity-50"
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
