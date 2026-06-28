"use client";

import { useState, useTransition, useCallback } from "react";
import { cn } from "@/lib/utils";
import {
  saveTimesheetDraft,
  submitTimesheet,
  getTimesheetForWeek,
} from "@/actions/employee";
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Trash2,
  Save,
  Send,
  CalendarDays,
  Palmtree,
  AlertCircle,
  CheckCircle2,
  Loader2,
  Info,
  CalendarRange,
  CircleCheck,
} from "lucide-react";

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

interface TimesheetEntry {
  id?: string;
  projectId: string | null;
  projectName?: string | null;
  projectActivityId?: string | null;
  projectActivityName?: string | null;
  activityTypeId: string | null;
  activityTypeName?: string | null;
  hours: number;
  description: string;
  workLocation?: string;
  shift?: string;
  category?: string;
  workItemId?: string | null;
}

interface TimesheetDay {
  id: string;
  workDate: string;
  expectedHours: number;
  loggedHours: number;
  isHoliday: boolean;
  isLeave: boolean;
  holidayName: string | null;
  entries: TimesheetEntry[];
}

interface TimesheetHeader {
  id: string;
  weekStart: string;
  weekEnd: string;
  expectedHours: number;
  submittedHours: number;
  status: string;
}

interface ProjectOption {
  id: string;
  name: string;
  projectCode: string;
  deliveryManagerName?: string | null;
}

interface ActivityTypeOption {
  id: string;
  code: string;
  name: string;
  billingType: string;
}

interface ProjectActivityOption {
  id: string;
  projectId: string;
  name: string;
  billingType: string;
}

interface WeeklyTimesheetClientProps {
  initialHeader: TimesheetHeader;
  initialDays: TimesheetDay[];
  allocatedProjects: ProjectOption[];
  projectActivities: ProjectActivityOption[];
  activityTypes: ActivityTypeOption[];
  isBench: boolean;
  weeklyHours: number;
  workingHoursPerDay: number;
  weekendDays: string[];
  employeeId: string;
}

// ─────────────────────────────────────────────────────────────────────────────
// Shared field styling
// ─────────────────────────────────────────────────────────────────────────────

const fieldCls =
  "w-full rounded-lg border border-input bg-background px-2.5 py-2 text-xs text-foreground transition focus:outline-none focus:ring-2 focus:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50";
const labelCls =
  "mb-1 block font-clock text-[0.56rem] font-medium uppercase tracking-[0.14em] text-muted-foreground";

function statusStyle(status: string) {
  switch (status) {
    case "SUBMITTED":
    case "PARTIALLY_APPROVED":
      return "bg-primary/12 text-primary";
    case "APPROVED":
      return "bg-success/12 text-success";
    case "REJECTED":
    case "OVERDUE":
      return "bg-destructive/12 text-destructive";
    case "RETURNED":
      return "bg-warning/15 text-warning";
    default:
      return "bg-muted text-muted-foreground";
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Component
// ─────────────────────────────────────────────────────────────────────────────

export default function WeeklyTimesheetClient({
  initialHeader,
  initialDays,
  allocatedProjects,
  projectActivities,
  activityTypes,
  isBench,
  weeklyHours,
  workingHoursPerDay,
  weekendDays,
  employeeId,
}: WeeklyTimesheetClientProps) {
  const [header, setHeader] = useState<TimesheetHeader>(initialHeader);
  const [days, setDays] = useState<TimesheetDay[]>(initialDays);
  const [isPending, startTransition] = useTransition();
  const [message, setMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [savingIndicator, setSavingIndicator] = useState(false);

  const isEditable = header.status === "DRAFT" || header.status === "RETURNED";

  // ─────────────────────────────────────────────────────────────────────────
  // Week Navigation
  // ─────────────────────────────────────────────────────────────────────────

  const loadWeek = (isoDate?: string) => {
    startTransition(async () => {
      const result = await getTimesheetForWeek(employeeId, isoDate);
      if (result.success && result.data) {
        setHeader(result.data.header);
        setDays(result.data.days);
        setMessage(null);
      }
    });
  };

  const navigateWeek = (direction: "prev" | "next") => {
    const currentStart = new Date(header.weekStart);
    const newStart = new Date(currentStart);
    newStart.setDate(currentStart.getDate() + (direction === "next" ? 7 : -7));
    loadWeek(newStart.toISOString());
  };

  const [mountNow] = useState(() => Date.now());
  const isCurrentWeek =
    mountNow >= new Date(header.weekStart).getTime() &&
    mountNow <= new Date(header.weekEnd).getTime();

  // ─────────────────────────────────────────────────────────────────────────
  // Entry Management
  // ─────────────────────────────────────────────────────────────────────────

  const addEntry = (dayIndex: number) => {
    const newDays = [...days];
    const defaultProjectId = allocatedProjects[0]?.id || null;
    const defaultProjectActivityId = defaultProjectId
      ? projectActivities.find((pa) => pa.projectId === defaultProjectId)?.id ||
        null
      : null;

    newDays[dayIndex] = {
      ...newDays[dayIndex],
      entries: [
        ...newDays[dayIndex].entries,
        {
          projectId: defaultProjectId,
          projectActivityId: defaultProjectActivityId,
          activityTypeId: defaultProjectId ? null : activityTypes[0]?.id || null,
          hours: 0,
          description: "",
          workLocation: "OFFSHORE",
          shift: "DAY",
          category: isBench ? "BENCH" : "PROJECT_DELIVERY",
          workItemId: null,
        },
      ],
    };
    setDays(newDays);
  };

  const removeEntry = (dayIndex: number, entryIndex: number) => {
    const newDays = [...days];
    newDays[dayIndex] = {
      ...newDays[dayIndex],
      entries: newDays[dayIndex].entries.filter((_, i) => i !== entryIndex),
    };
    newDays[dayIndex].loggedHours = newDays[dayIndex].entries.reduce(
      (sum, e) => sum + e.hours,
      0
    );
    setDays(newDays);
  };

  const updateEntry = (
    dayIndex: number,
    entryIndex: number,
    field: keyof TimesheetEntry,
    value: string | number | null
  ) => {
    const newDays = [...days];
    const entry = { ...newDays[dayIndex].entries[entryIndex] };

    if (field === "hours") {
      entry.hours =
        typeof value === "number" ? value : parseFloat(value as string) || 0;
    } else if (field === "projectId") {
      entry.projectId = value as string | null;
      if (entry.projectId) {
        const firstAct = projectActivities.find(
          (pa) => pa.projectId === entry.projectId
        );
        entry.projectActivityId = firstAct ? firstAct.id : null;
        entry.activityTypeId = null;
      } else {
        entry.projectActivityId = null;
        entry.activityTypeId = activityTypes[0]?.id || null;
      }
    } else if (field === "projectActivityId") {
      entry.projectActivityId = value as string | null;
    } else if (field === "activityTypeId") {
      entry.activityTypeId = value as string | null;
    } else if (field === "description") {
      entry.description = value as string;
    } else if (field === "workLocation") {
      entry.workLocation = value as string;
    } else if (field === "shift") {
      entry.shift = value as string;
    } else if (field === "category") {
      entry.category = value as string;
    } else if (field === "workItemId") {
      entry.workItemId = value as string | null;
    }

    newDays[dayIndex].entries[entryIndex] = entry;
    newDays[dayIndex].loggedHours = newDays[dayIndex].entries.reduce(
      (sum, e) => sum + e.hours,
      0
    );
    setDays(newDays);
  };

  // ─────────────────────────────────────────────────────────────────────────
  // Validation
  // ─────────────────────────────────────────────────────────────────────────

  const getDayValidation = useCallback(
    (day: TimesheetDay) => {
      if (day.isLeave) return null;

      const dayName = new Date(day.workDate)
        .toLocaleDateString("en-US", { weekday: "long" })
        .toLowerCase();
      const isWeekendOrHoliday = weekendDays.includes(dayName) || day.isHoliday;

      if (day.loggedHours > workingHoursPerDay) {
        return {
          type: "error" as const,
          message: `Over by ${day.loggedHours - workingHoursPerDay}h`,
        };
      }

      if (
        !isWeekendOrHoliday &&
        day.loggedHours > 0 &&
        day.loggedHours < workingHoursPerDay
      ) {
        return {
          type: "warning" as const,
          message: `${workingHoursPerDay - day.loggedHours}h left`,
        };
      }
      return null;
    },
    [workingHoursPerDay, weekendDays]
  );

  const totalLoggedHours = days.reduce((sum, d) => sum + d.loggedHours, 0);
  const remainingHours = weeklyHours - totalLoggedHours;
  const hasValidationErrors = days.some(
    (d) => getDayValidation(d)?.type === "error"
  );
  const canSubmit =
    isEditable && totalLoggedHours >= weeklyHours && !hasValidationErrors;
  const weekPct =
    weeklyHours > 0
      ? Math.min(100, Math.round((totalLoggedHours / weeklyHours) * 100))
      : 0;

  // ─────────────────────────────────────────────────────────────────────────
  // Save Draft
  // ─────────────────────────────────────────────────────────────────────────

  const handleSaveDraft = () => {
    setMessage(null);
    setSavingIndicator(true);
    startTransition(async () => {
      const entries = days.flatMap((day) =>
        day.entries
          .filter((e) => e.hours > 0 || e.description)
          .map((e) => ({
            dayId: day.id,
            projectId: e.projectId,
            projectActivityId: e.projectActivityId || null,
            activityTypeId: e.activityTypeId || null,
            hours: e.hours,
            description: e.description || "—",
            workLocation: e.workLocation || "OFFSHORE",
            shift: e.shift || "DAY",
            category: e.category || "PROJECT_DELIVERY",
            workItemId: e.workItemId || null,
          }))
      );

      const result = await saveTimesheetDraft({
        timesheetHeaderId: header.id,
        entries,
      });

      setSavingIndicator(false);
      if (result.success) {
        setMessage({ type: "success", text: "Draft saved." });
        setTimeout(() => setMessage(null), 3000);
      } else {
        setMessage({
          type: "error",
          text: result.error || "Failed to save draft.",
        });
      }
    });
  };

  // ─────────────────────────────────────────────────────────────────────────
  // Submit
  // ─────────────────────────────────────────────────────────────────────────

  const handleSubmit = () => {
    setMessage(null);
    startTransition(async () => {
      const entries = days.flatMap((day) =>
        day.entries
          .filter((e) => e.hours > 0)
          .map((e) => ({
            dayId: day.id,
            projectId: e.projectId,
            projectActivityId: e.projectActivityId || null,
            activityTypeId: e.activityTypeId || null,
            hours: e.hours,
            description: e.description || "—",
            workLocation: e.workLocation || "OFFSHORE",
            shift: e.shift || "DAY",
            category: e.category || "PROJECT_DELIVERY",
            workItemId: e.workItemId || null,
          }))
      );

      const saveResult = await saveTimesheetDraft({
        timesheetHeaderId: header.id,
        entries,
      });

      if (!saveResult.success) {
        setMessage({
          type: "error",
          text: saveResult.error || "Failed to save before submit.",
        });
        return;
      }

      const submitResult = await submitTimesheet(header.id);
      if (submitResult.success) {
        setHeader({ ...header, status: "SUBMITTED" });
        setMessage({
          type: "success",
          text: "Timesheet submitted for approval.",
        });
      } else {
        setMessage({
          type: "error",
          text: submitResult.error || "Failed to submit.",
        });
      }
    });
  };

  // ─────────────────────────────────────────────────────────────────────────
  // Helpers
  // ─────────────────────────────────────────────────────────────────────────

  const formatDate = (
    dateStr: string,
    format: "short" | "day" | "full" = "short"
  ) => {
    const date = new Date(dateStr);
    if (format === "day")
      return date.toLocaleDateString("en-US", { weekday: "long" });
    if (format === "full")
      return date.toLocaleDateString("en-US", {
        weekday: "short",
        month: "short",
        day: "numeric",
      });
    return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  };

  const scrollToDay = (i: number) => {
    document
      .getElementById(`ts-day-${i}`)
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  // ─────────────────────────────────────────────────────────────────────────
  // Render
  // ─────────────────────────────────────────────────────────────────────────

  return (
    <div className="space-y-6">
      {/* Toast */}
      {message && (
        <div
          role="status"
          aria-live="polite"
          className={cn(
            "flex items-center gap-2.5 rounded-xl border p-3 text-sm animate-in fade-in slide-in-from-top-1 duration-200",
            message.type === "success"
              ? "border-success/30 bg-success/8 text-success"
              : "border-destructive/30 bg-destructive/8 text-destructive"
          )}
        >
          {message.type === "success" ? (
            <CircleCheck className="size-4 shrink-0" />
          ) : (
            <AlertCircle className="size-4 shrink-0" />
          )}
          {message.text}
        </div>
      )}

      {/* ── Command deck: week nav + overview ───────────────────────────── */}
      <section
        className="wp-rise relative overflow-hidden rounded-3xl border border-border bg-card p-5 shadow-xl shadow-primary/5 sm:p-6"
        style={{ animationDelay: "100ms" }}
      >
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              "radial-gradient(55% 90% at 0% 0%, color-mix(in oklch, var(--primary), transparent 90%), transparent 60%)",
          }}
        />

        {/* Week navigator */}
        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => navigateWeek("prev")}
              disabled={isPending}
              aria-label="Previous week"
              className="inline-flex size-9 items-center justify-center rounded-lg border border-border text-muted-foreground transition-colors hover:border-primary/40 hover:bg-accent hover:text-foreground disabled:opacity-50"
            >
              <ChevronLeft className="size-4" />
            </button>
            <div className="min-w-[12rem] text-center">
              <h2 className="font-display text-lg font-bold tracking-tight text-foreground">
                {formatDate(header.weekStart)} – {formatDate(header.weekEnd)}
              </h2>
              <p className="font-clock text-[0.6rem] uppercase tracking-[0.16em] text-muted-foreground">
                {new Date(header.weekStart).getFullYear()}
                {isCurrentWeek ? " · This week" : ""}
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigateWeek("next")}
              disabled={isPending}
              aria-label="Next week"
              className="inline-flex size-9 items-center justify-center rounded-lg border border-border text-muted-foreground transition-colors hover:border-primary/40 hover:bg-accent hover:text-foreground disabled:opacity-50"
            >
              <ChevronRight className="size-4" />
            </button>
          </div>

          <div className="flex items-center gap-2.5">
            {isPending && (
              <Loader2 className="size-4 animate-spin text-primary" />
            )}
            {!isCurrentWeek && (
              <button
                type="button"
                onClick={() => loadWeek()}
                disabled={isPending}
                className="inline-flex items-center gap-1.5 rounded-lg border border-border px-2.5 py-1.5 font-clock text-[0.6rem] font-medium uppercase tracking-[0.14em] text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground disabled:opacity-50"
              >
                <CalendarRange className="size-3.5" />
                This week
              </button>
            )}
            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-clock text-[0.6rem] font-bold uppercase tracking-[0.12em]",
                statusStyle(header.status)
              )}
            >
              <span className="size-1.5 rounded-full bg-current opacity-70" />
              {header.status.replace("_", " ")}
            </span>
          </div>
        </div>

        {/* Day-strip overview */}
        <div className="relative mt-6 grid grid-cols-7 gap-1.5 sm:gap-3">
          {days.map((day, i) => {
            const dayShort = new Date(day.workDate)
              .toLocaleDateString("en-US", { weekday: "short" })
              .slice(0, 3);
            const dateNum = new Date(day.workDate).getDate();
            const dayName = formatDate(day.workDate, "day").toLowerCase();
            const isWeekend = weekendDays.includes(dayName);
            const ratio = Math.min(1, day.loggedHours / workingHoursPerDay);
            const v = getDayValidation(day);

            const barColor = day.isLeave
              ? "bg-primary/60"
              : day.isHoliday
                ? "bg-warning"
                : v?.type === "error"
                  ? "bg-destructive"
                  : day.loggedHours >= workingHoursPerDay
                    ? "bg-success"
                    : day.loggedHours > 0
                      ? "bg-primary"
                      : "bg-transparent";

            return (
              <button
                key={day.id}
                type="button"
                onClick={() => scrollToDay(i)}
                className={cn(
                  "group flex flex-col items-center gap-1.5 rounded-xl border p-2 transition-colors",
                  isWeekend
                    ? "border-transparent"
                    : "border-border/60 hover:border-primary/40 hover:bg-accent/40"
                )}
              >
                <span
                  className={cn(
                    "font-clock text-[0.56rem] font-medium uppercase tracking-[0.1em]",
                    isWeekend ? "text-muted-foreground/50" : "text-muted-foreground"
                  )}
                >
                  {dayShort}
                </span>
                <div className="relative flex h-14 w-5 items-end overflow-hidden rounded-full bg-muted">
                  <div
                    className={cn("w-full rounded-full transition-all duration-500", barColor)}
                    style={{ height: `${Math.max(ratio * 100, day.loggedHours > 0 ? 12 : 0)}%` }}
                  />
                </div>
                <span
                  className={cn(
                    "font-clock text-[0.62rem] font-semibold tabular-nums",
                    day.loggedHours > 0 ? "text-foreground" : "text-muted-foreground/50"
                  )}
                >
                  {day.loggedHours}
                </span>
                <span className="font-clock text-[0.5rem] tabular-nums text-muted-foreground/40">
                  {dateNum}
                </span>
              </button>
            );
          })}
        </div>

        {/* Weekly totals + progress */}
        <div className="relative mt-6 border-t border-border pt-5">
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-xl border border-border bg-muted/30 p-3">
              <p className={labelCls}>Expected</p>
              <p className="font-clock text-2xl font-semibold tabular-nums text-foreground">
                {weeklyHours}h
              </p>
            </div>
            <div className="rounded-xl border border-border bg-muted/30 p-3">
              <p className={labelCls}>Logged</p>
              <p
                className={cn(
                  "font-clock text-2xl font-semibold tabular-nums",
                  totalLoggedHours >= weeklyHours ? "text-success" : "text-primary"
                )}
              >
                {totalLoggedHours}h
              </p>
            </div>
            <div className="rounded-xl border border-border bg-muted/30 p-3">
              <p className={labelCls}>Remaining</p>
              <p
                className={cn(
                  "font-clock text-2xl font-semibold tabular-nums",
                  remainingHours > 0
                    ? "text-warning"
                    : remainingHours === 0
                      ? "text-success"
                      : "text-destructive"
                )}
              >
                {remainingHours}h
              </p>
            </div>
          </div>

          <div className="mt-4 flex items-center gap-3">
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
              <div
                className={cn(
                  "h-full rounded-full transition-all duration-700",
                  totalLoggedHours >= weeklyHours ? "bg-success" : "bg-primary"
                )}
                style={{ width: `${weekPct}%` }}
              />
            </div>
            <span className="font-clock text-[0.66rem] font-semibold tabular-nums text-muted-foreground">
              {weekPct}%
            </span>
          </div>
          {remainingHours > 0 && isEditable && (
            <p className="mt-2.5 flex items-center gap-1.5 text-xs text-warning">
              <AlertCircle className="size-3.5" />
              Log {remainingHours} more hour{remainingHours !== 1 ? "s" : ""} to
              unlock submit.
            </p>
          )}
        </div>
      </section>

      {/* ── Daily entries ───────────────────────────────────────────────── */}
      <div className="space-y-4">
        {days.map((day, dayIndex) => {
          const dayName = formatDate(day.workDate, "day");
          const dateStr = formatDate(day.workDate, "full");
          const isWeekend = weekendDays.includes(dayName.toLowerCase());
          const validation = getDayValidation(day);
          const muted = isWeekend || day.isHoliday || day.isLeave;
          const dayRatio = Math.min(
            100,
            (day.loggedHours / workingHoursPerDay) * 100
          );

          return (
            <section
              key={day.id}
              id={`ts-day-${dayIndex}`}
              className={cn(
                "scroll-mt-24 overflow-hidden rounded-3xl border bg-card transition-colors",
                validation?.type === "error"
                  ? "border-destructive/40"
                  : "border-border"
              )}
            >
              {/* Day header */}
              <div className="flex items-center justify-between gap-3 px-5 py-3.5">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h3
                    className={cn(
                      "font-display text-sm font-semibold",
                      muted ? "text-muted-foreground" : "text-foreground"
                    )}
                  >
                    {dayName}
                  </h3>
                  <span className="font-clock text-[0.6rem] uppercase tracking-[0.12em] text-muted-foreground/60">
                    {dateStr}
                  </span>
                  {day.isHoliday && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-warning/15 px-2 py-0.5 font-clock text-[0.56rem] font-bold uppercase tracking-[0.1em] text-warning">
                      <Palmtree className="size-3" />
                      {day.holidayName || "Holiday"}
                    </span>
                  )}
                  {day.isLeave && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-primary/12 px-2 py-0.5 font-clock text-[0.56rem] font-bold uppercase tracking-[0.1em] text-primary">
                      <CalendarDays className="size-3" />
                      Leave
                    </span>
                  )}
                  {isWeekend && !day.isHoliday && !day.isLeave && (
                    <span className="rounded-full bg-muted px-2 py-0.5 font-clock text-[0.56rem] font-bold uppercase tracking-[0.1em] text-muted-foreground">
                      Weekend
                    </span>
                  )}
                </div>
                <div className="flex shrink-0 items-center gap-2.5">
                  {validation && (
                    <span
                      className={cn(
                        "font-clock text-[0.6rem] font-medium uppercase tracking-[0.08em]",
                        validation.type === "error"
                          ? "text-destructive"
                          : "text-warning"
                      )}
                    >
                      {validation.message}
                    </span>
                  )}
                  <span
                    className={cn(
                      "font-clock text-sm font-semibold tabular-nums",
                      day.loggedHours > 0
                        ? "text-foreground"
                        : "text-muted-foreground/50"
                    )}
                  >
                    {day.loggedHours}
                    <span className="text-muted-foreground/50">
                      /{workingHoursPerDay}h
                    </span>
                  </span>
                </div>
              </div>

              {/* Day progress hairline */}
              {!muted && (
                <div className="h-1 bg-muted">
                  <div
                    className={cn(
                      "h-full transition-all duration-500",
                      validation?.type === "error"
                        ? "bg-destructive"
                        : day.loggedHours >= workingHoursPerDay
                          ? "bg-success"
                          : "bg-primary"
                    )}
                    style={{ width: `${dayRatio}%` }}
                  />
                </div>
              )}

              {/* Auto-filled banner */}
              {(day.isHoliday || day.isLeave) && (
                <div className="border-t border-border bg-muted/30 px-5 py-3">
                  <p className="flex items-center gap-2 text-xs text-muted-foreground">
                    {day.isHoliday ? (
                      <Palmtree className="size-3.5 text-warning" />
                    ) : (
                      <CalendarDays className="size-3.5 text-primary" />
                    )}
                    {day.isHoliday
                      ? `${day.holidayName || "Public holiday"} — ${workingHoursPerDay}h auto-filled.`
                      : `Approved leave — ${workingHoursPerDay}h auto-filled. Logged hours are fixed.`}
                  </p>
                </div>
              )}

              {/* Entries */}
              {!day.isLeave && (
                <div className="space-y-3 p-4">
                  {isWeekend && day.entries.length === 0 && (
                    <p className="py-1 text-center text-xs text-muted-foreground/70">
                      Weekend — no regular entry required.
                    </p>
                  )}

                  {day.entries.map((entry, entryIndex) => {
                    const approver = entry.projectId
                      ? allocatedProjects.find((p) => p.id === entry.projectId)
                          ?.deliveryManagerName
                      : null;
                    return (
                      <div
                        key={entryIndex}
                        className="rounded-xl border border-border bg-muted/20 p-3.5"
                      >
                        <div className="grid grid-cols-12 gap-3">
                          {/* Project */}
                          <label className="col-span-12 md:col-span-4">
                            <span className={labelCls}>Project</span>
                            <select
                              value={entry.projectId || ""}
                              onChange={(e) =>
                                updateEntry(
                                  dayIndex,
                                  entryIndex,
                                  "projectId",
                                  e.target.value || null
                                )
                              }
                              disabled={!isEditable}
                              className={fieldCls}
                            >
                              <option value="">Select project</option>
                              {allocatedProjects.map((p) => (
                                <option key={p.id} value={p.id}>
                                  {p.name}
                                </option>
                              ))}
                            </select>
                            {approver && (
                              <span className="mt-1 block font-clock text-[0.56rem] uppercase tracking-[0.1em] text-muted-foreground">
                                Approver: {approver}
                              </span>
                            )}
                          </label>

                          {/* Activity */}
                          <label className="col-span-12 md:col-span-4">
                            <span className={labelCls}>Activity</span>
                            {entry.projectId ? (
                              <select
                                value={entry.projectActivityId || ""}
                                onChange={(e) =>
                                  updateEntry(
                                    dayIndex,
                                    entryIndex,
                                    "projectActivityId",
                                    e.target.value || null
                                  )
                                }
                                disabled={!isEditable}
                                className={fieldCls}
                              >
                                <option value="">Select task</option>
                                {projectActivities
                                  .filter(
                                    (pa) => pa.projectId === entry.projectId
                                  )
                                  .map((pa) => (
                                    <option key={pa.id} value={pa.id}>
                                      {pa.name} (
                                      {pa.billingType === "BILLABLE"
                                        ? "Billable"
                                        : "Non-Billable"}
                                      )
                                    </option>
                                  ))}
                              </select>
                            ) : (
                              <select
                                value={entry.activityTypeId || ""}
                                onChange={(e) =>
                                  updateEntry(
                                    dayIndex,
                                    entryIndex,
                                    "activityTypeId",
                                    e.target.value || null
                                  )
                                }
                                disabled={!isEditable}
                                className={fieldCls}
                              >
                                <option value="">Select activity</option>
                                {activityTypes.map((at) => (
                                  <option key={at.id} value={at.id}>
                                    {at.name} (
                                    {at.billingType === "BILLABLE"
                                      ? "Billable"
                                      : "Non-Billable"}
                                    )
                                  </option>
                                ))}
                              </select>
                            )}
                          </label>

                          {/* Location */}
                          <label className="col-span-4 md:col-span-2">
                            <span className={labelCls}>Location</span>
                            <select
                              value={entry.workLocation || "OFFSHORE"}
                              onChange={(e) =>
                                updateEntry(
                                  dayIndex,
                                  entryIndex,
                                  "workLocation",
                                  e.target.value
                                )
                              }
                              disabled={!isEditable}
                              className={fieldCls}
                            >
                              <option value="OFFSHORE">Offshore</option>
                              <option value="ONSITE">Onsite</option>
                            </select>
                          </label>

                          {/* Shift */}
                          <label className="col-span-4 md:col-span-2">
                            <span className={labelCls}>Shift</span>
                            <select
                              value={entry.shift || "DAY"}
                              onChange={(e) =>
                                updateEntry(
                                  dayIndex,
                                  entryIndex,
                                  "shift",
                                  e.target.value
                                )
                              }
                              disabled={!isEditable}
                              className={fieldCls}
                            >
                              <option value="DAY">Day</option>
                              <option value="NOON">Noon</option>
                              <option value="NIGHT">Night</option>
                            </select>
                          </label>

                          {/* Category */}
                          <label className="col-span-4 md:col-span-3">
                            <span className={labelCls}>Category</span>
                            <select
                              value={entry.category || "PROJECT_DELIVERY"}
                              onChange={(e) =>
                                updateEntry(
                                  dayIndex,
                                  entryIndex,
                                  "category",
                                  e.target.value
                                )
                              }
                              disabled={!isEditable}
                              className={fieldCls}
                            >
                              <option value="PROJECT_DELIVERY">
                                Project Delivery
                              </option>
                              <option value="BENCH">Bench</option>
                              <option value="BOOTCAMP">Bootcamp</option>
                              <option value="MANAGEMENT">Management</option>
                              <option value="OJT">OJT</option>
                              <option value="ONDEMAND">Ondemand</option>
                              <option value="PRIMARY_SUPPORT">
                                Primary Support
                              </option>
                            </select>
                          </label>

                          {/* Hours */}
                          <label className="col-span-3 md:col-span-2">
                            <span className={labelCls}>Hours</span>
                            <input
                              type="number"
                              step="0.5"
                              min="0"
                              max={workingHoursPerDay}
                              value={entry.hours || ""}
                              onChange={(e) =>
                                updateEntry(
                                  dayIndex,
                                  entryIndex,
                                  "hours",
                                  parseFloat(e.target.value) || 0
                                )
                              }
                              disabled={!isEditable}
                              className={cn(
                                fieldCls,
                                "font-clock tabular-nums",
                                validation?.type === "error" &&
                                  "border-destructive focus:ring-destructive/40"
                              )}
                            />
                          </label>

                          {/* Description */}
                          <label className="col-span-9 md:col-span-4">
                            <span className={labelCls}>Description</span>
                            <input
                              type="text"
                              value={entry.description}
                              onChange={(e) =>
                                updateEntry(
                                  dayIndex,
                                  entryIndex,
                                  "description",
                                  e.target.value
                                )
                              }
                              disabled={!isEditable}
                              placeholder="What did you work on?"
                              className={cn(
                                fieldCls,
                                "placeholder:text-muted-foreground/50"
                              )}
                            />
                          </label>

                          {/* Delete */}
                          <div className="col-span-12 flex items-end justify-end md:col-span-1">
                            {isEditable && (
                              <button
                                type="button"
                                onClick={() =>
                                  removeEntry(dayIndex, entryIndex)
                                }
                                aria-label="Remove entry"
                                className="inline-flex size-9 items-center justify-center rounded-lg text-muted-foreground/60 transition-colors hover:bg-destructive/10 hover:text-destructive"
                              >
                                <Trash2 className="size-4" />
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}

                  {isEditable && (
                    <button
                      type="button"
                      onClick={() => addEntry(dayIndex)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-border px-3 py-2 text-xs font-medium text-primary transition-colors hover:border-primary/50 hover:bg-primary/5"
                    >
                      <Plus className="size-3.5" />
                      Add entry
                    </button>
                  )}

                  {day.entries.length === 0 && !isEditable && !isWeekend && (
                    <p className="py-2 text-center text-xs text-muted-foreground/60">
                      No entries for this day.
                    </p>
                  )}
                </div>
              )}
            </section>
          );
        })}
      </div>

      {/* ── Sticky action bar ───────────────────────────────────────────── */}
      {isEditable ? (
        <div className="sticky bottom-4 z-20">
          <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card/90 p-4 shadow-2xl shadow-black/10 backdrop-blur-xl sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2.5 text-xs text-muted-foreground">
              {savingIndicator ? (
                <span className="flex items-center gap-1.5 text-primary">
                  <Loader2 className="size-3.5 animate-spin" />
                  Saving…
                </span>
              ) : (
                <Info className="size-4 shrink-0" />
              )}
              <span>
                {isBench
                  ? "Log bench activity — training, documentation, learning."
                  : "Log hours against your allocated projects."}
              </span>
            </div>
            <div className="flex items-center gap-3">
              <span className="hidden font-clock text-xs tabular-nums text-muted-foreground sm:inline">
                <span className="font-semibold text-foreground">
                  {totalLoggedHours}
                </span>
                /{weeklyHours}h
              </span>
              <button
                type="button"
                onClick={handleSaveDraft}
                disabled={isPending}
                className="inline-flex items-center gap-2 rounded-xl border border-border px-4 py-2.5 text-sm font-semibold text-foreground transition-colors hover:bg-accent disabled:opacity-50"
              >
                <Save className="size-4" />
                Save draft
              </button>
              <button
                type="button"
                onClick={handleSubmit}
                disabled={isPending || !canSubmit}
                title={
                  !canSubmit && remainingHours > 0
                    ? `Log ${remainingHours} more hours to submit`
                    : undefined
                }
                className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm shadow-primary/20 transition-all hover:shadow-md hover:shadow-primary/30 disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none"
              >
                <Send className="size-4" />
                Submit week
              </button>
            </div>
          </div>
        </div>
      ) : (
        header.status !== "DRAFT" && (
          <div className="flex flex-col items-center gap-2 rounded-3xl border border-border bg-card p-7 text-center">
            <span className="flex size-11 items-center justify-center rounded-xl bg-success/12 text-success">
              <CheckCircle2 className="size-5" />
            </span>
            <p className="text-sm text-muted-foreground">
              This timesheet has been{" "}
              <span className="font-semibold text-foreground">
                {header.status.replace("_", " ").toLowerCase()}
              </span>
              .
            </p>
          </div>
        )
      )}
    </div>
  );
}
