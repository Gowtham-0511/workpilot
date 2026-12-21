"use client";

import React, { useState } from "react";
import { withBasePath } from "@/lib/basePath";
import {
  CheckCircle2,
  XCircle,
  AlertCircle,
  Clock,
  DollarSign,
  UserMinus,
  UserPlus,
  Calendar,
  ChevronRight,
  Inbox,
  MousePointerClick,
  FileText,
  X,
  ExternalLink,
  CalendarDays,
  Sparkles,
} from "lucide-react";
import { cn } from "@/lib/utils";
import TimesheetReviewModal from "@/components/TimesheetReviewModal";

interface UniversalApprovalsClientProps {
  initialApprovals: any[];
  otherUsers: { id: string; displayName: string }[];
  currentUserId: string;
}

/**
 * Each approval type owns one accent so the manager learns to recognize the
 * queue by colour. The same metadata drives the count segments, the list-row
 * spine, and the detail header — colour encodes type, not decoration.
 */
const TYPE_ORDER = ["Timesheet", "Leave", "Expense", "Resource Request", "Employee Release"] as const;

const TYPE_META: Record<
  string,
  { label: string; Icon: typeof Clock; fg: string; bg: string; spine: string; ring: string }
> = {
  Timesheet: {
    label: "Timesheets",
    Icon: Clock,
    fg: "text-amber-600 dark:text-amber-400",
    bg: "bg-amber-500/10",
    spine: "bg-amber-500",
    ring: "ring-amber-500/40",
  },
  Leave: {
    label: "Leave",
    Icon: Calendar,
    fg: "text-sky-600 dark:text-sky-400",
    bg: "bg-sky-500/10",
    spine: "bg-sky-500",
    ring: "ring-sky-500/40",
  },
  Expense: {
    label: "Expenses",
    Icon: DollarSign,
    fg: "text-emerald-600 dark:text-emerald-400",
    bg: "bg-emerald-500/10",
    spine: "bg-emerald-500",
    ring: "ring-emerald-500/40",
  },
  "Resource Request": {
    label: "Resource Req",
    Icon: UserPlus,
    fg: "text-indigo-600 dark:text-indigo-400",
    bg: "bg-indigo-500/10",
    spine: "bg-indigo-500",
    ring: "ring-indigo-500/40",
  },
  "Employee Release": {
    label: "Releases",
    Icon: UserMinus,
    fg: "text-rose-600 dark:text-rose-400",
    bg: "bg-rose-500/10",
    spine: "bg-rose-500",
    ring: "ring-rose-500/40",
  },
};

function priorityBadge(priority: string) {
  switch (priority) {
    case "HIGH":
      return "border-destructive/30 bg-destructive/10 text-destructive";
    case "MEDIUM":
      return "border-warning/30 bg-warning/10 text-warning";
    default:
      return "border-border bg-muted text-muted-foreground";
  }
}

export default function UniversalApprovalsClient({
  initialApprovals,
  otherUsers,
  currentUserId,
}: UniversalApprovalsClientProps) {
  const [approvals, setApprovals] = useState(initialApprovals);
  const [selectedItems, setSelectedItems] = useState<string[]>([]);
  const [typeFilter, setTypeFilter] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("");
  const [detailItem, setDetailItem] = useState<any | null>(null);

  const [loading, setLoading] = useState(false);
  const [comment, setComment] = useState("");
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [timesheetModalOpen, setTimesheetModalOpen] = useState(false);

  const visibleApprovals = approvals.filter((item) => item.employeeId !== currentUserId);

  const filteredApprovals = visibleApprovals.filter((item) => {
    const matchesType = !typeFilter || item.type === typeFilter;
    const matchesPriority = !priorityFilter || item.priority === priorityFilter;
    return matchesType && matchesPriority;
  });

  const toggleSelect = (id: string) => {
    setSelectedItems((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const allVisibleSelected =
    filteredApprovals.length > 0 && filteredApprovals.every((a) => selectedItems.includes(a.id));

  const toggleSelectAll = () => {
    if (allVisibleSelected) {
      setSelectedItems([]);
    } else {
      setSelectedItems(filteredApprovals.map((a) => a.id));
    }
  };

  const handleAction = async (id: string, type: string, action: "APPROVE" | "REJECT", customComment?: string) => {
    setLoading(true);
    setMessage(null);
    try {
      const commentToSend = customComment !== undefined ? customComment : comment;
      const res = await fetch(withBasePath(`/api/approvals/${id}`), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, type, comments: commentToSend }),
      });

      const data = await res.json();
      if (!res.ok || data.error) {
        throw new Error(data.error || "Failed to process request");
      }

      setMessage({ type: "success", text: `Successfully ${action.toLowerCase()}d ${type.toLowerCase()}.` });
      setApprovals((prev) => prev.filter((item) => item.id !== id));
      setDetailItem(null);
      setTimesheetModalOpen(false);
      setComment("");
    } catch (err: any) {
      setMessage({ type: "error", text: err.message });
    } finally {
      setLoading(false);
    }
  };

  const handleBulkAction = async (action: "APPROVE" | "REJECT") => {
    if (selectedItems.length === 0) return;
    setLoading(true);
    setMessage(null);

    const itemsToProcess = approvals
      .filter((a) => selectedItems.includes(a.id))
      .map((a) => ({ id: a.id, type: a.type }));

    try {
      const res = await fetch(withBasePath(`/api/approvals`), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ actionType: "BULK", action, items: itemsToProcess }),
      });

      const data = await res.json();
      if (!res.ok || data.error) {
        throw new Error(data.error || "Failed to process bulk request");
      }

      setMessage({ type: "success", text: `Successfully processed bulk action for ${selectedItems.length} items.` });
      setApprovals((prev) => prev.filter((item) => !selectedItems.includes(item.id)));
      setSelectedItems([]);
    } catch (err: any) {
      setMessage({ type: "error", text: err.message });
    } finally {
      setLoading(false);
    }
  };

  const metricCounts: Record<string, number> = {
    Timesheet: visibleApprovals.filter((a) => a.type === "Timesheet").length,
    Leave: visibleApprovals.filter((a) => a.type === "Leave").length,
    Expense: visibleApprovals.filter((a) => a.type === "Expense").length,
    "Resource Request": visibleApprovals.filter((a) => a.type === "Resource Request").length,
    "Employee Release": visibleApprovals.filter((a) => a.type === "Employee Release").length,
  };

  return (
    <div className="space-y-5">
      {/* Timesheet Full Weekly Grid Review Modal */}
      {detailItem && detailItem.type === "Timesheet" && (
        <TimesheetReviewModal
          isOpen={timesheetModalOpen}
          onClose={() => setTimesheetModalOpen(false)}
          timesheetHeaderId={detailItem.id}
          employeeName={detailItem.employeeName}
          employeeId={detailItem.employeeId}
          weekStart={detailItem.meta.weekStart}
          managedProjectIds={
            detailItem.meta.entries?.map((e: any) => e.projectId).filter(Boolean)
          }
          managedProjectNames={
            Array.from(
              new Set(
                detailItem.meta.entries
                  ?.map((e: any) => e.projectName)
                  .filter(Boolean)
              )
            ) as string[]
          }
          onApprove={(cmt) => handleAction(detailItem.id, "Timesheet", "APPROVE", cmt)}
          onReject={(cmt) => handleAction(detailItem.id, "Timesheet", "REJECT", cmt)}
          actionLoading={loading}
        />
      )}

      {/* Triage segments — type-coded filter + live counts */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {TYPE_ORDER.map((type) => {
          const meta = TYPE_META[type];
          const Icon = meta.Icon;
          const isActive = typeFilter === type;
          return (
            <button
              key={type}
              type="button"
              aria-pressed={isActive}
              onClick={() => setTypeFilter((prev) => (prev === type ? "" : type))}
              className={cn(
                "group relative flex items-center gap-3 overflow-hidden rounded-xl border bg-card p-4 text-left shadow-sm transition-colors hover:border-primary/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
                isActive ? "border-primary/50 ring-2 ring-ring/30" : "border-border"
              )}
            >
              <span className={cn("absolute inset-y-0 left-0 w-1", meta.spine)} aria-hidden />
              <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-lg", meta.bg)}>
                <Icon className={cn("size-5", meta.fg)} />
              </span>
              <span className="min-w-0">
                <span className="block font-display text-2xl font-semibold leading-none tabular-nums text-foreground">
                  {metricCounts[type]}
                </span>
                <span className="mt-1 block truncate font-clock text-[0.56rem] uppercase tracking-[0.12em] text-muted-foreground">
                  {meta.label}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      {/* Toolbar */}
      <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Filter by type"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="rounded-lg border border-border bg-background px-3 py-2 text-xs font-medium text-foreground transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring/40"
          >
            <option value="">All Types</option>
            {TYPE_ORDER.map((type) => (
              <option key={type} value={type}>
                {TYPE_META[type].label}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by priority"
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="rounded-lg border border-border bg-background px-3 py-2 text-xs font-medium text-foreground transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring/40"
          >
            <option value="">All Priorities</option>
            <option value="HIGH">High</option>
            <option value="MEDIUM">Medium</option>
            <option value="LOW">Low</option>
          </select>

          {(typeFilter || priorityFilter) && (
            <button
              onClick={() => {
                setTypeFilter("");
                setPriorityFilter("");
              }}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              <X className="size-3.5" />
              Clear
            </button>
          )}
        </div>

        {selectedItems.length > 0 && (
          <div className="flex items-center gap-2">
            <span className="font-clock text-[0.62rem] uppercase tracking-[0.1em] text-muted-foreground">
              {selectedItems.length} selected
            </span>
            <button
              onClick={() => handleBulkAction("APPROVE")}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-lg bg-success px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-success/90 disabled:opacity-50"
            >
              <CheckCircle2 className="size-3.5" />
              Approve
            </button>
            <button
              onClick={() => handleBulkAction("REJECT")}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-lg bg-destructive px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-destructive/90 disabled:opacity-50"
            >
              <XCircle className="size-3.5" />
              Reject
            </button>
          </div>
        )}
      </div>

      {/* Message */}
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

      {/* Inbox layout */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* List pane */}
        <div className="space-y-3 lg:col-span-2">
          {filteredApprovals.length > 0 && (
            <div className="flex items-center justify-between px-1">
              <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-muted-foreground">
                <input
                  type="checkbox"
                  checked={allVisibleSelected}
                  onChange={toggleSelectAll}
                  className="size-3.5 rounded border-border bg-background text-primary focus:ring-2 focus:ring-ring/40"
                />
                Select all
              </label>
              <span className="font-clock text-[0.62rem] uppercase tracking-[0.1em] text-muted-foreground">
                {filteredApprovals.length} item{filteredApprovals.length === 1 ? "" : "s"}
              </span>
            </div>
          )}

          {filteredApprovals.length === 0 ? (
            <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-border bg-card p-12 text-center shadow-sm">
              <div className="flex size-12 items-center justify-center rounded-full bg-success/10">
                <Inbox className="size-6 text-success" />
              </div>
              <h3 className="font-display text-base font-semibold text-foreground">
                Your inbox is empty
              </h3>
              <p className="text-sm text-muted-foreground">
                {typeFilter || priorityFilter
                  ? "No items match these filters."
                  : "Every submission has been processed."}
              </p>
            </div>
          ) : (
            filteredApprovals.map((item) => {
              const meta = TYPE_META[item.type] ?? TYPE_META.Timesheet;
              const Icon = meta.Icon;
              const isSelected = detailItem?.id === item.id;
              return (
                <div
                  key={item.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => setDetailItem(item)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setDetailItem(item);
                    }
                  }}
                  className={cn(
                    "relative flex cursor-pointer items-start gap-3 overflow-hidden rounded-xl border bg-card p-4 pl-5 shadow-sm transition-colors hover:border-primary/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
                    isSelected ? "border-primary/60 ring-2 ring-ring/30" : "border-border"
                  )}
                >
                  <span className={cn("absolute inset-y-0 left-0 w-1", meta.spine)} aria-hidden />

                  <input
                    type="checkbox"
                    aria-label={`Select ${item.type} from ${item.employeeName}`}
                    checked={selectedItems.includes(item.id)}
                    onChange={() => toggleSelect(item.id)}
                    onClick={(e) => e.stopPropagation()}
                    className="mt-1 size-4 shrink-0 rounded border-border bg-background text-primary focus:ring-2 focus:ring-ring/40"
                  />

                  <span
                    className={cn(
                      "flex size-9 shrink-0 items-center justify-center rounded-lg",
                      meta.bg
                    )}
                  >
                    <Icon className={cn("size-5", meta.fg)} />
                  </span>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className={cn("font-clock text-[0.56rem] font-semibold uppercase tracking-[0.12em]", meta.fg)}>
                        {item.type}
                      </span>
                      <span
                        className={cn(
                          "inline-flex rounded-full border px-2 py-0.5 text-[0.6rem] font-semibold uppercase tracking-wide",
                          priorityBadge(item.priority)
                        )}
                      >
                        {item.priority}
                      </span>
                    </div>
                    <h4 className="mt-1 truncate text-sm font-semibold text-foreground">
                      {item.employeeName}
                    </h4>
                    <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                      {item.details}
                    </p>
                    <div className="mt-2 flex items-center justify-between">
                      <span className="block font-clock text-[0.58rem] uppercase tracking-[0.1em] text-muted-foreground">
                        {new Date(item.date).toLocaleDateString()}
                      </span>
                      {item.type === "Timesheet" && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setDetailItem(item);
                            setTimesheetModalOpen(true);
                          }}
                          className="inline-flex items-center gap-1 font-clock text-[0.6rem] font-bold uppercase tracking-wider text-primary hover:underline"
                        >
                          View Full Timesheet <ExternalLink className="size-3" />
                        </button>
                      )}
                    </div>
                  </div>

                  <ChevronRight className="size-5 shrink-0 self-center text-muted-foreground/50" />
                </div>
              );
            })
          )}
        </div>

        {/* Detail pane */}
        <div className="lg:sticky lg:top-6 lg:h-fit">
          <div className="flex min-h-[400px] flex-col rounded-xl border border-border bg-card p-6 shadow-sm">
            {detailItem ? (
              (() => {
                const meta = TYPE_META[detailItem.type] ?? TYPE_META.Timesheet;
                const Icon = meta.Icon;
                return (
                  <div className="flex flex-1 flex-col">
                    <div className="flex items-start gap-3">
                      <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-lg", meta.bg)}>
                        <Icon className={cn("size-5", meta.fg)} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <span className={cn("font-clock text-[0.58rem] font-semibold uppercase tracking-[0.12em]", meta.fg)}>
                          {detailItem.type}
                        </span>
                        <h3 className="font-display text-lg font-semibold text-foreground">
                          {detailItem.employeeName}
                        </h3>
                      </div>
                    </div>

                    <div className="mt-5 flex-1 space-y-4">
                      {detailItem.type === "Timesheet" && (
                        <div className="space-y-3">
                          {/* Full Timesheet CTA button */}
                          <button
                            type="button"
                            onClick={() => setTimesheetModalOpen(true)}
                            className="w-full flex items-center justify-center gap-2 rounded-xl border-2 border-primary/40 bg-primary/10 p-3 text-xs font-bold text-primary transition-all hover:bg-primary hover:text-primary-foreground shadow-xs group"
                          >
                            <CalendarDays className="size-4" />
                            <span>Open Full Weekly Timesheet Grid</span>
                            <ExternalLink className="size-3.5 opacity-70 group-hover:opacity-100 transition" />
                          </button>

                          <div className="rounded-lg border border-border bg-muted/30 p-4">
                            <div className="flex items-center justify-between mb-2">
                              <span className="block font-clock text-[0.56rem] uppercase tracking-[0.12em] text-muted-foreground">
                                Logged Hours Summary
                              </span>
                              <span className="font-clock text-xs font-bold text-foreground tabular-nums">
                                {detailItem.meta.totalHours} hrs
                              </span>
                            </div>
                            <div className="space-y-2">
                              {detailItem.meta.entries.map((entry: any) => (
                                <div
                                  key={entry.id}
                                  className="flex items-start justify-between gap-3 border-b border-border pb-2 text-xs last:border-0 last:pb-0"
                                >
                                  <div className="min-w-0">
                                    <span className="block font-semibold text-foreground">
                                      {entry.projectName} ({entry.projectCode})
                                    </span>
                                    <span className="whitespace-pre-line text-[0.7rem] text-muted-foreground">
                                      {entry.activityName} — {entry.description}
                                    </span>
                                  </div>
                                  <span className={cn("shrink-0 font-semibold tabular-nums", meta.fg)}>
                                    {entry.hours} hrs
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>
                        </div>
                      )}


                      {detailItem.type === "Leave" && (
                        <div className="space-y-3 text-xs">
                          <div className="grid grid-cols-2 gap-3">
                            <div className="rounded-lg border border-border bg-muted/30 p-3">
                              <span className="block font-clock text-[0.54rem] uppercase tracking-[0.1em] text-muted-foreground">
                                From
                              </span>
                              <span className="font-semibold text-foreground">
                                {new Date(detailItem.meta.fromDate).toLocaleDateString()}
                              </span>
                            </div>
                            <div className="rounded-lg border border-border bg-muted/30 p-3">
                              <span className="block font-clock text-[0.54rem] uppercase tracking-[0.1em] text-muted-foreground">
                                To
                              </span>
                              <span className="font-semibold text-foreground">
                                {new Date(detailItem.meta.toDate).toLocaleDateString()}
                              </span>
                            </div>
                          </div>
                          <div>
                            <span className="block font-clock text-[0.54rem] uppercase tracking-[0.1em] text-muted-foreground">
                              Reason
                            </span>
                            <p className="mt-1 rounded-lg border border-border bg-muted/30 p-3 leading-relaxed text-muted-foreground">
                              {detailItem.meta.reason}
                            </p>
                          </div>
                        </div>
                      )}

                      {detailItem.type === "Expense" && (
                        <div className="space-y-3 text-xs">
                          <div className="flex items-center justify-between rounded-lg border border-border bg-muted/30 p-4">
                            <div>
                              <span className="block font-clock text-[0.54rem] uppercase tracking-[0.1em] text-muted-foreground">
                                Amount Claimed
                              </span>
                              <span className="font-display text-lg font-semibold tabular-nums text-foreground">
                                {detailItem.meta.currency} {detailItem.meta.amount}
                              </span>
                            </div>
                            <span className={cn("flex size-10 items-center justify-center rounded-lg", meta.bg)}>
                              <FileText className={cn("size-5", meta.fg)} />
                            </span>
                          </div>
                          <div>
                            <span className="block font-clock text-[0.54rem] uppercase tracking-[0.1em] text-muted-foreground">
                              Type
                            </span>
                            <span className="font-semibold text-foreground">{detailItem.meta.type}</span>
                          </div>
                          <div>
                            <span className="block font-clock text-[0.54rem] uppercase tracking-[0.1em] text-muted-foreground">
                              Description
                            </span>
                            <p className="mt-1 rounded-lg border border-border bg-muted/30 p-3 leading-relaxed text-muted-foreground">
                              {detailItem.meta.description}
                            </p>
                          </div>
                        </div>
                      )}

                      {detailItem.type === "Resource Request" && (
                        <div className="space-y-3 text-xs">
                          <div className="grid grid-cols-2 gap-3">
                            <div className="rounded-lg border border-border bg-muted/30 p-3">
                              <span className="block font-clock text-[0.54rem] uppercase tracking-[0.1em] text-muted-foreground">
                                Role Required
                              </span>
                              <span className="font-semibold text-foreground">
                                {detailItem.meta.designation}
                              </span>
                            </div>
                            <div className="rounded-lg border border-border bg-muted/30 p-3">
                              <span className="block font-clock text-[0.54rem] uppercase tracking-[0.1em] text-muted-foreground">
                                Quantity
                              </span>
                              <span className="font-semibold text-foreground">
                                {detailItem.meta.quantity} Engineers
                              </span>
                            </div>
                          </div>
                          <div className="rounded-lg border border-border bg-muted/30 p-3">
                            <span className="block font-clock text-[0.54rem] uppercase tracking-[0.1em] text-muted-foreground">
                              Required Experience
                            </span>
                            <span className="font-semibold text-foreground">
                              {detailItem.meta.experience} Years
                            </span>
                          </div>
                        </div>
                      )}

                      {detailItem.type === "Employee Release" && (
                        <div className="space-y-3 text-xs">
                          <div className="rounded-lg border border-border bg-muted/30 p-3">
                            <span className="block font-clock text-[0.54rem] uppercase tracking-[0.1em] text-muted-foreground">
                              Current Project
                            </span>
                            <span className="font-semibold text-foreground">
                              {detailItem.meta.projectName}
                            </span>
                          </div>
                          <div className="rounded-lg border border-border bg-muted/30 p-3">
                            <span className="block font-clock text-[0.54rem] uppercase tracking-[0.1em] text-muted-foreground">
                              Requested Release Date
                            </span>
                            <span className="font-semibold text-foreground">
                              {new Date(detailItem.meta.releaseDate).toLocaleDateString()}
                            </span>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Action form */}
                    <div className="mt-5 space-y-3 border-t border-border pt-4">
                      <textarea
                        value={comment}
                        onChange={(e) => setComment(e.target.value)}
                        placeholder="Add a comment — optional to approve, required to reject."
                        className="min-h-[80px] w-full rounded-lg border border-border bg-background p-3 text-xs text-foreground transition-colors placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring/40"
                      />
                      <div className="flex gap-2">
                        <button
                          onClick={() => handleAction(detailItem.id, detailItem.type, "APPROVE")}
                          disabled={loading}
                          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-success py-2.5 text-xs font-semibold text-white transition-colors hover:bg-success/90 active:scale-[0.98] disabled:opacity-50"
                        >
                          <CheckCircle2 className="size-4" />
                          Approve
                        </button>
                        <button
                          onClick={() => handleAction(detailItem.id, detailItem.type, "REJECT")}
                          disabled={loading}
                          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-destructive py-2.5 text-xs font-semibold text-white transition-colors hover:bg-destructive/90 active:scale-[0.98] disabled:opacity-50"
                        >
                          <XCircle className="size-4" />
                          Reject
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })()
            ) : (
              <div className="flex flex-1 flex-col items-center justify-center py-16 text-center">
                <div className="flex size-12 items-center justify-center rounded-full bg-muted">
                  <MousePointerClick className="size-6 text-muted-foreground" />
                </div>
                <h4 className="mt-4 font-display text-sm font-semibold text-foreground">
                  Select an item to review
                </h4>
                <p className="mt-1 max-w-[220px] text-xs text-muted-foreground">
                  Choose any card from the inbox to inspect details and approve or reject it.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
