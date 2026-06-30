"use client";

import { useState, useTransition, useCallback, useEffect } from "react";
import { cn } from "@/lib/utils";
import {
  saveTimesheetDraft,
  submitTimesheet,
  getTimesheetForWeek,
  applyLeave,
  suggestTimesheetEntries,
  type SuggestedTimesheetEntry,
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
  Lock,
  CalendarClock,
  Sparkles,
  X,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

interface TimesheetEntry {
  id?: string;
  projectId: string;
  projectName?: string | null;
  projectActivityId: string;
  projectActivityName?: string | null;
  billingType: "BILLABLE" | "NON_BILLABLE";
  hours: number;
  description: string;
  workLocation?: string;
  shift?: string;
  category?: string;
  workLocationId?: string | null;
  shiftId?: string | null;
  categoryId?: string | null;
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
}

export interface LeaveTypeOption {
  id: string;
  code: string;
  name: string;
  isPaid: boolean;
}

interface OptionItem {
  id: string;
  code: string;
  name: string;
}

interface WeeklyTimesheetClientProps {
  initialHeader: TimesheetHeader;
  initialDays: TimesheetDay[];
  allocatedProjects: ProjectOption[];
  projectActivities: ProjectActivityOption[];
  isBench: boolean;
  weeklyHours: number;
  workingHoursPerDay: number;
  weekendDays: string[];
  employeeId: string;
  leaveTypes: LeaveTypeOption[];
  shiftOptions: OptionItem[];
  locationOptions: OptionItem[];
  categoryOptions: OptionItem[];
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

/** Default focused day: today if it's in-week, else the first working day. */
function computeDefaultDayIndex(
  daysArr: TimesheetDay[],
  weekendDays: string[]
): number {
  const todayStr = new Date().toDateString();
  const todayIdx = daysArr.findIndex(
    (d) => new Date(d.workDate).toDateString() === todayStr
  );
  if (todayIdx >= 0) return todayIdx;
  const weekdayIdx = daysArr.findIndex((d) => {
    const name = new Date(d.workDate)
      .toLocaleDateString("en-US", { weekday: "long" })
      .toLowerCase();
    return !weekendDays.includes(name);
  });
  return weekdayIdx >= 0 ? weekdayIdx : 0;
}

function BillablePill({ billable }: { billable: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-clock text-[0.52rem] font-bold uppercase tracking-[0.1em]",
        billable
          ? "bg-success/12 text-success"
          : "bg-muted text-muted-foreground"
      )}
    >
      <span className="size-1 rounded-full bg-current" />
      {billable ? "Billable" : "Non-billable"}
    </span>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Component
// ─────────────────────────────────────────────────────────────────────────────

export default function WeeklyTimesheetClient({
  initialHeader,
  initialDays,
  allocatedProjects,
  projectActivities,
  isBench,
  workingHoursPerDay,
  weekendDays,
  employeeId,
  leaveTypes,
  shiftOptions = [],
  locationOptions = [],
  categoryOptions = [],
}: WeeklyTimesheetClientProps) {
  const [header, setHeader] = useState<TimesheetHeader>(initialHeader);
  const [days, setDays] = useState<TimesheetDay[]>(initialDays);
  const [selectedDayIndex, setSelectedDayIndex] = useState<number>(() =>
    computeDefaultDayIndex(initialDays, weekendDays)
  );
  const [isPending, startTransition] = useTransition();
  const [message, setMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [savingIndicator, setSavingIndicator] = useState(false);
  const [isSuggesting, setIsSuggesting] = useState(false);

  // Leave request dialog states
  const [leaveModalOpen, setLeaveModalOpen] = useState(false);
  const [leaveTypeId, setLeaveTypeId] = useState("");
  const [leaveFromDate, setLeaveFromDate] = useState("");
  const [leaveToDate, setLeaveToDate] = useState("");
  const [leaveReason, setLeaveReason] = useState("");
  const [leaveError, setLeaveError] = useState<string | null>(null);
  const [leaveSuccess, setLeaveSuccess] = useState<string | null>(null);
  const [isLeavePending, startLeaveTransition] = useTransition();

  useEffect(() => {
    if (leaveTypes.length > 0 && !leaveTypeId) {
      setLeaveTypeId(leaveTypes[0].id);
    }
  }, [leaveTypes, leaveTypeId]);

  const calculateLeaveDays = (from: string, to: string): number => {
    if (!from || !to) return 0;
    const start = new Date(from);
    const end = new Date(to);
    if (end < start) return 0;
    let count = 0;
    const cursor = new Date(start);
    while (cursor <= end) {
      const day = cursor.getDay();
      if (day !== 0 && day !== 6) count++;
      cursor.setDate(cursor.getDate() + 1);
    }
    return count;
  };

  const leaveTotalDays = calculateLeaveDays(leaveFromDate, leaveToDate);

  const resetLeaveForm = () => {
    setLeaveFromDate("");
    setLeaveToDate("");
    setLeaveReason("");
    setLeaveError(null);
    setLeaveSuccess(null);
  };

  const handleLeaveSubmit = () => {
    setLeaveError(null);
    setLeaveSuccess(null);

    if (!leaveTypeId || !leaveFromDate || !leaveToDate) {
      setLeaveError("Please fill all required fields.");
      return;
    }
    if (leaveTotalDays <= 0) {
      setLeaveError("The end date must be on or after the start date.");
      return;
    }

    startLeaveTransition(async () => {
      const result = await applyLeave({
        employeeId,
        leaveTypeId,
        fromDate: leaveFromDate,
        toDate: leaveToDate,
        totalDays: leaveTotalDays,
        reason: leaveReason || undefined,
      });

      if (result.success) {
        setLeaveSuccess("Leave request submitted successfully.");
        resetLeaveForm();
        loadWeek(header.weekStart);
        setTimeout(() => {
          setLeaveModalOpen(false);
          setLeaveSuccess(null);
        }, 1500);
      } else {
        setLeaveError(result.error || "Failed to apply for leave.");
      }
    });
  };

  const isEditable =
    header.status === "DRAFT" ||
    header.status === "RETURNED" ||
    header.status === "OVERDUE" ||
    header.status === "REJECTED";

  // ─────────────────────────────────────────────────────────────────────────
  // Week Navigation
  // ─────────────────────────────────────────────────────────────────────────

  const loadWeek = (isoDate?: string) => {
    startTransition(async () => {
      const result = await getTimesheetForWeek(employeeId, isoDate);
      if (result.success && result.data) {
        setHeader(result.data.header);
        setDays(result.data.days);
        setSelectedDayIndex(
          computeDefaultDayIndex(result.data.days, weekendDays)
        );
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
    const defaultProjectId = allocatedProjects[0]?.id || "";
    const defaultProjectActivityId = defaultProjectId
      ? projectActivities.find((pa) => pa.projectId === defaultProjectId)?.id ||
        ""
      : "";

    const defaultLocation = locationOptions.find((lo) => lo.code === "OFFSHORE") || locationOptions[0];
    const defaultShift = shiftOptions.find((so) => so.code === "DAY") || shiftOptions[0];
    const defaultCategory = categoryOptions.find((co) => co.code === (isBench ? "BENCH" : "PROJECT_DELIVERY")) || categoryOptions[0];

    const defaultBillingType = "BILLABLE";

    newDays[dayIndex] = {
      ...newDays[dayIndex],
      entries: [
        ...newDays[dayIndex].entries,
        {
          projectId: defaultProjectId,
          projectActivityId: defaultProjectActivityId,
          billingType: defaultBillingType as "BILLABLE" | "NON_BILLABLE",
          hours: 0,
          description: "",
          workLocation: defaultLocation?.code || "OFFSHORE",
          shift: defaultShift?.code || "DAY",
          category: defaultCategory?.code || (isBench ? "BENCH" : "PROJECT_DELIVERY"),
          workLocationId: defaultLocation?.id || null,
          shiftId: defaultShift?.id || null,
          categoryId: defaultCategory?.id || null,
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
      entry.projectId = (value as string) || "";
      if (entry.projectId) {
        const firstAct = projectActivities.find(
          (pa) => pa.projectId === entry.projectId
        );
        entry.projectActivityId = firstAct ? firstAct.id : "";
      } else {
        entry.projectActivityId = "";
      }
    } else if (field === "projectActivityId") {
      entry.projectActivityId = (value as string) || "";
    } else if (field === "billingType") {
      entry.billingType = value as "BILLABLE" | "NON_BILLABLE";
    } else if (field === "description") {
      entry.description = value as string;
    } else if (field === "workLocationId") {
      entry.workLocationId = value as string | null;
      // Keep workLocation string code in sync for components that might read it
      const option = locationOptions.find((lo) => lo.id === value);
      if (option) entry.workLocation = option.code;
    } else if (field === "shiftId") {
      entry.shiftId = value as string | null;
      const option = shiftOptions.find((so) => so.id === value);
      if (option) entry.shift = option.code;
    } else if (field === "categoryId") {
      entry.categoryId = value as string | null;
      const option = categoryOptions.find((co) => co.id === value);
      if (option) entry.category = option.code;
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

  const entryBillable = useCallback(
    (entry: TimesheetEntry): boolean | null => {
      return entry.billingType === "BILLABLE";
    },
    []
  );

  // The week's expected hours are calculated server-side from the country
  // policy minus holidays and approved leave (see getTimesheetForWeek). Always
  // gate on this value rather than the flat weekly policy hours, so the UI
  // agrees with the server's submit validation even on holiday/leave weeks.
  const expectedHours = header.expectedHours;
  const totalLoggedHours = days.reduce((sum, d) => sum + d.loggedHours, 0);
  const remainingHours = expectedHours - totalLoggedHours;
  // Holiday and approved-leave days are auto-filled with a full day of hours
  // that count toward "logged" but contribute 0 to "expected". Split them out
  // so the summary explains why logged can exceed expected, and never surface a
  // confusing negative remaining to the employee.
  const coveredHours = days.reduce(
    (sum, d) => sum + (d.isHoliday || d.isLeave ? d.loggedHours : 0),
    0
  );
  const workedHours = totalLoggedHours - coveredHours;
  const displayRemaining = Math.max(0, remainingHours);
  const hasValidationErrors = days.some(
    (d) => getDayValidation(d)?.type === "error"
  );
  const canSubmit =
    isEditable && totalLoggedHours >= expectedHours && !hasValidationErrors;
  const weekPct =
    expectedHours > 0
      ? Math.min(100, Math.round((totalLoggedHours / expectedHours) * 100))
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
            projectId: e.projectId || "",
            projectActivityId: e.projectActivityId || "",
            billingType: e.billingType || "BILLABLE",
            hours: e.hours,
            description: e.description || "—",
            workLocationId: e.workLocationId || locationOptions.find((lo) => lo.code === "OFFSHORE")?.id || locationOptions[0]?.id || "",
            shiftId: e.shiftId || shiftOptions.find((so) => so.code === "DAY")?.id || shiftOptions[0]?.id || "",
            categoryId: e.categoryId || categoryOptions.find((co) => co.code === (isBench ? "BENCH" : "PROJECT_DELIVERY"))?.id || categoryOptions[0]?.id || "",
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
  // AI Suggestions — fills empty working days with a reviewable draft
  // ─────────────────────────────────────────────────────────────────────────

  const handleSuggest = () => {
    setMessage(null);
    setIsSuggesting(true);
    startTransition(async () => {
      const result = await suggestTimesheetEntries({
        timesheetHeaderId: header.id,
      });
      setIsSuggesting(false);

      if (!result.success || !result.data) {
        setMessage({
          type: "error",
          text: result.error || "Failed to generate suggestions.",
        });
        return;
      }

      const { suggestions, filledDays, aiEnabled } = result.data;
      if (filledDays === 0) {
        setMessage({
          type: "success",
          text: "No empty working days to fill — you're all set.",
        });
        return;
      }

      const defaultLocation =
        locationOptions.find((lo) => lo.code === "OFFSHORE") ||
        locationOptions[0];
      const defaultShift =
        shiftOptions.find((so) => so.code === "DAY") || shiftOptions[0];
      const defaultCategory =
        categoryOptions.find(
          (co) => co.code === (isBench ? "BENCH" : "PROJECT_DELIVERY")
        ) || categoryOptions[0];

      const byDay = new Map<string, SuggestedTimesheetEntry[]>(
        suggestions.map((s) => [s.dayId, s.entries])
      );

      setDays((prev) =>
        prev.map((day) => {
          const suggested = byDay.get(day.id);
          if (!suggested) return day;

          const newEntries: TimesheetEntry[] = suggested.map((s) => ({
            projectId: s.projectId,
            projectActivityId: s.projectActivityId,
            billingType: s.billingType,
            hours: s.hours,
            description: s.description,
            workLocation: defaultLocation?.code || "OFFSHORE",
            shift: defaultShift?.code || "DAY",
            category:
              defaultCategory?.code || (isBench ? "BENCH" : "PROJECT_DELIVERY"),
            workLocationId: defaultLocation?.id || null,
            shiftId: defaultShift?.id || null,
            categoryId: defaultCategory?.id || null,
            workItemId: null,
          }));

          return {
            ...day,
            entries: newEntries,
            loggedHours: newEntries.reduce((sum, e) => sum + e.hours, 0),
          };
        })
      );

      setMessage({
        type: "success",
        text: `${aiEnabled ? "AI-drafted" : "Drafted"} ${filledDays} day${
          filledDays !== 1 ? "s" : ""
        }. Review and edit, then save or submit.`,
      });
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
            projectId: e.projectId || "",
            projectActivityId: e.projectActivityId || "",
            billingType: e.billingType || "BILLABLE",
            hours: e.hours,
            description: e.description || "—",
            workLocationId:
              e.workLocationId ||
              locationOptions.find((lo) => lo.code === "OFFSHORE")?.id ||
              locationOptions[0]?.id ||
              "",
            shiftId:
              e.shiftId ||
              shiftOptions.find((so) => so.code === "DAY")?.id ||
              shiftOptions[0]?.id ||
              "",
            categoryId:
              e.categoryId ||
              categoryOptions.find(
                (co) => co.code === (isBench ? "BENCH" : "PROJECT_DELIVERY")
              )?.id ||
              categoryOptions[0]?.id ||
              "",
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

  const stepDay = (direction: "prev" | "next") => {
    setSelectedDayIndex((i) =>
      direction === "next"
        ? Math.min(days.length - 1, i + 1)
        : Math.max(0, i - 1)
    );
  };

  // ─────────────────────────────────────────────────────────────────────────
  // Render
  // ─────────────────────────────────────────────────────────────────────────

  const selectedDay = days[selectedDayIndex];
  const todayStr = new Date(mountNow).toDateString();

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

      {/* ── Command deck: week nav + day selector + overview ─────────────── */}
      <section
        className="wp-rise relative overflow-hidden rounded-2xl border border-border bg-card p-4 shadow-lg shadow-primary/5 sm:p-5"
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
              className="inline-flex size-8 items-center justify-center rounded-lg border border-border text-muted-foreground transition-colors hover:border-primary/40 hover:bg-accent hover:text-foreground disabled:opacity-50"
            >
              <ChevronLeft className="size-4" />
            </button>
            <div className="min-w-[10rem] text-center">
              <h2 className="font-display text-base font-bold tracking-tight text-foreground">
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
              className="inline-flex size-8 items-center justify-center rounded-lg border border-border text-muted-foreground transition-colors hover:border-primary/40 hover:bg-accent hover:text-foreground disabled:opacity-50"
            >
              <ChevronRight className="size-4" />
            </button>
          </div>

          <div className="flex items-center gap-2.5">
            {isPending && (
              <Loader2 className="size-4 animate-spin text-primary" />
            )}

            {/* Request Leave Modal */}
            <Dialog open={leaveModalOpen} onOpenChange={setLeaveModalOpen}>
              <DialogTrigger asChild>
                <button
                  type="button"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border px-2.5 py-1.5 font-clock text-[0.6rem] font-medium uppercase tracking-[0.14em] text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
                >
                  <CalendarClock className="size-3.5 text-primary" />
                  Request Leave
                </button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-[425px]">
                <DialogHeader>
                  <DialogTitle className="flex items-center gap-2 text-foreground">
                    <CalendarClock className="size-5 text-primary" />
                    Request Time Off
                  </DialogTitle>
                  <DialogDescription>
                    Submit a leave request directly. Approved leaves will automatically reflect on your timesheet.
                  </DialogDescription>
                </DialogHeader>

                <div className="grid gap-4 py-4">
                  {/* Toast-like notifications inline in Dialog */}
                  {(leaveSuccess || leaveError) && (
                    <div
                      role="status"
                      aria-live="polite"
                      className={cn(
                        "flex items-center gap-2.5 rounded-xl border p-3 text-sm animate-in fade-in slide-in-from-top-1 duration-200",
                        leaveSuccess
                          ? "border-success/30 bg-success/8 text-success"
                          : "border-destructive/30 bg-destructive/8 text-destructive"
                      )}
                    >
                      {leaveSuccess ? (
                        <CircleCheck className="size-4 shrink-0" />
                      ) : (
                        <AlertCircle className="size-4 shrink-0" />
                      )}
                      {leaveSuccess || leaveError}
                    </div>
                  )}

                  <div className="grid gap-2">
                    <span className={labelCls}>
                      Leave type <span className="text-destructive">*</span>
                    </span>
                    <select
                      value={leaveTypeId}
                      onChange={(e) => setLeaveTypeId(e.target.value)}
                      className={fieldCls}
                    >
                      {leaveTypes.map((lt) => (
                        <option key={lt.id} value={lt.id}>
                          {lt.name} {lt.isPaid ? "(Paid)" : "(Unpaid)"}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="grid gap-2">
                      <span className={labelCls}>
                        From <span className="text-destructive">*</span>
                      </span>
                      <input
                        type="date"
                        value={leaveFromDate}
                        onChange={(e) => setLeaveFromDate(e.target.value)}
                        className={cn(fieldCls, "dark:[color-scheme:dark]")}
                      />
                    </div>
                    <div className="grid gap-2">
                      <span className={labelCls}>
                        To <span className="text-destructive">*</span>
                      </span>
                      <input
                        type="date"
                        value={leaveToDate}
                        min={leaveFromDate}
                        onChange={(e) => setLeaveToDate(e.target.value)}
                        className={cn(fieldCls, "dark:[color-scheme:dark]")}
                      />
                    </div>
                  </div>

                  {leaveTotalDays > 0 && (
                    <div className="flex items-center gap-2 rounded-xl border border-primary/20 bg-primary/5 px-3 py-2 text-xs text-primary">
                      <CalendarDays className="size-4 shrink-0" />
                      <span className="font-clock tabular-nums">
                        {leaveTotalDays} working day{leaveTotalDays > 1 ? "s" : ""}
                      </span>
                    </div>
                  )}

                  <div className="grid gap-2">
                    <span className={labelCls}>Reason</span>
                    <textarea
                      value={leaveReason}
                      onChange={(e) => setLeaveReason(e.target.value)}
                      rows={3}
                      placeholder="Optional notes for your approver..."
                      className={cn(
                        fieldCls,
                        "resize-none placeholder:text-muted-foreground/50"
                      )}
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-3 border-t border-border pt-4">
                  <button
                    type="button"
                    onClick={() => {
                      resetLeaveForm();
                      setLeaveModalOpen(false);
                    }}
                    className="rounded-xl border border-border px-4 py-2 text-xs font-medium text-foreground transition-colors hover:bg-accent"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleLeaveSubmit}
                    disabled={isLeavePending || leaveTotalDays <= 0}
                    className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2 text-xs font-semibold text-primary-foreground shadow-sm shadow-primary/20 transition-all hover:shadow-md hover:shadow-primary/30 disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none"
                  >
                    {isLeavePending ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <Send className="size-3.5" />
                    )}
                    {isLeavePending ? "Submitting…" : "Submit"}
                  </button>
                </div>
              </DialogContent>
            </Dialog>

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

        {/* Day selector strip — compact chips; click a day to edit it below */}
        <div
          role="tablist"
          aria-label="Days of the week"
          className="relative mt-4 grid grid-cols-7 gap-1.5 sm:gap-2"
        >
          {days.map((day, i) => {
            const dayShort = new Date(day.workDate)
              .toLocaleDateString("en-US", { weekday: "short" })
              .slice(0, 3);
            const dateNum = new Date(day.workDate).getDate();
            const dayName = formatDate(day.workDate, "day").toLowerCase();
            const isWeekend = weekendDays.includes(dayName);
            const isToday = new Date(day.workDate).toDateString() === todayStr;
            const isSelected = i === selectedDayIndex;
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
                role="tab"
                aria-selected={isSelected}
                onClick={() => setSelectedDayIndex(i)}
                className={cn(
                  "group relative flex flex-col gap-1.5 rounded-xl border px-2 py-1.5 text-left transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                  isSelected
                    ? "border-primary/50 bg-primary/[0.06] shadow-sm shadow-primary/10"
                    : isWeekend
                      ? "border-transparent hover:bg-accent/30"
                      : "border-border/60 hover:border-primary/40 hover:bg-accent/40"
                )}
              >
                <div className="flex items-center justify-between gap-1">
                  <span
                    className={cn(
                      "flex items-center gap-1 font-clock text-[0.54rem] font-semibold uppercase tracking-[0.06em]",
                      isSelected
                        ? "text-primary"
                        : isWeekend
                          ? "text-muted-foreground/50"
                          : "text-muted-foreground"
                    )}
                  >
                    {dayShort}
                    {isToday && (
                      <span className="size-1 rounded-full bg-primary" />
                    )}
                  </span>
                  <span className="font-clock text-[0.54rem] tabular-nums text-muted-foreground/40">
                    {dateNum}
                  </span>
                </div>
                <span
                  className={cn(
                    "font-clock text-sm font-semibold leading-none tabular-nums",
                    day.loggedHours > 0
                      ? "text-foreground"
                      : "text-muted-foreground/40"
                  )}
                >
                  {day.loggedHours}
                  <span className="text-[0.6rem] font-normal text-muted-foreground/40">
                    h
                  </span>
                </span>
                <div className="h-1 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className={cn(
                      "h-full rounded-full transition-all duration-500",
                      barColor
                    )}
                    style={{
                      width: `${Math.max(ratio * 100, day.loggedHours > 0 ? 14 : 0)}%`,
                    }}
                  />
                </div>
              </button>
            );
          })}
        </div>

        {/* Weekly totals + progress — inline, no boxes */}
        <div className="relative mt-4 flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
          <div className="flex items-center gap-4 sm:gap-6">
            <div>
              <p className="font-clock text-[0.52rem] font-medium uppercase tracking-[0.14em] text-muted-foreground">
                Expected
              </p>
              <p className="font-clock text-lg font-semibold tabular-nums text-foreground">
                {expectedHours}h
              </p>
            </div>
            <span className="h-8 w-px bg-border" />
            <div>
              <p className="font-clock text-[0.52rem] font-medium uppercase tracking-[0.14em] text-muted-foreground">
                Logged
              </p>
              <p
                className={cn(
                  "font-clock text-lg font-semibold tabular-nums",
                  totalLoggedHours >= expectedHours
                    ? "text-success"
                    : "text-primary"
                )}
              >
                {totalLoggedHours}h
              </p>
            </div>
            <span className="h-8 w-px bg-border" />
            <div>
              <p className="font-clock text-[0.52rem] font-medium uppercase tracking-[0.14em] text-muted-foreground">
                Remaining
              </p>
              <p
                className={cn(
                  "font-clock text-lg font-semibold tabular-nums",
                  displayRemaining > 0 ? "text-warning" : "text-success"
                )}
              >
                {displayRemaining}h
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 sm:max-w-sm sm:flex-1">
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted ring-1 ring-inset ring-border">
              <div
                className={cn(
                  "h-full rounded-full bg-gradient-to-r transition-all duration-700",
                  totalLoggedHours >= expectedHours
                    ? "from-success to-chart-5"
                    : "from-primary to-chart-3"
                )}
                style={{ width: `${weekPct}%` }}
              />
            </div>
            <span className="font-clock text-[0.66rem] font-semibold tabular-nums text-muted-foreground">
              {weekPct}%
            </span>
          </div>
        </div>
        {coveredHours > 0 && (
          <p className="relative mt-2.5 font-clock text-xs tabular-nums text-muted-foreground">
            {totalLoggedHours}h ={" "}
            <span className="text-foreground">{workedHours}h worked</span>
            {" + "}
            <span className="text-foreground">
              {coveredHours}h holiday / leave
            </span>
          </p>
        )}
        {remainingHours > 0 && isEditable && (
          <p className="relative mt-2.5 flex items-center gap-1.5 text-xs text-warning">
            <AlertCircle className="size-3.5" />
            Log {remainingHours} more hour{remainingHours !== 1 ? "s" : ""} to
            unlock submit.
          </p>
        )}
      </section>

      {/* ── Focused day panel ───────────────────────────────────────────── */}
      {selectedDay &&
        (() => {
          const day = selectedDay;
          const dayIndex = selectedDayIndex;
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
              className={cn(
                "wp-rise overflow-hidden rounded-3xl border bg-card transition-colors",
                validation?.type === "error"
                  ? "border-destructive/40"
                  : "border-border"
              )}
              style={{ animationDelay: "160ms" }}
            >
              {/* Day header + stepper */}
              <div className="flex items-center justify-between gap-3 px-5 py-4">
                <div className="flex min-w-0 flex-wrap items-center gap-2.5">
                  <h3
                    className={cn(
                      "font-display text-lg font-bold tracking-tight",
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
                <div className="flex shrink-0 items-center gap-3">
                  <div className="flex flex-col items-end">
                    {validation && (
                      <span
                        className={cn(
                          "font-clock text-[0.58rem] font-medium uppercase tracking-[0.08em]",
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
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => stepDay("prev")}
                      disabled={dayIndex === 0}
                      aria-label="Previous day"
                      className="inline-flex size-8 items-center justify-center rounded-lg border border-border text-muted-foreground transition-colors hover:border-primary/40 hover:bg-accent hover:text-foreground disabled:opacity-40"
                    >
                      <ChevronLeft className="size-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => stepDay("next")}
                      disabled={dayIndex === days.length - 1}
                      aria-label="Next day"
                      className="inline-flex size-8 items-center justify-center rounded-lg border border-border text-muted-foreground transition-colors hover:border-primary/40 hover:bg-accent hover:text-foreground disabled:opacity-40"
                    >
                      <ChevronRight className="size-4" />
                    </button>
                  </div>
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
                <div className="space-y-3 p-4 sm:p-5">
                  {day.entries.map((entry, entryIndex) => {
                    const approver = entry.projectId
                      ? allocatedProjects.find((p) => p.id === entry.projectId)
                          ?.deliveryManagerName
                      : null;
                    const billable = entryBillable(entry);
                    return (
                      <div
                        key={entryIndex}
                        className="rounded-2xl border border-border bg-muted/20 p-4"
                      >
                        {/* Entry head: index · billability · remove */}
                        <div className="mb-3 flex items-center justify-between gap-2">
                          <span className="font-clock text-[0.54rem] font-medium uppercase tracking-[0.14em] text-muted-foreground/70">
                            Entry {entryIndex + 1}
                          </span>
                          <div className="flex items-center gap-2">
                            {billable !== null && (
                              <BillablePill billable={billable} />
                            )}
                            {isEditable && (
                              <button
                                type="button"
                                onClick={() =>
                                  removeEntry(dayIndex, entryIndex)
                                }
                                aria-label="Remove entry"
                                className="inline-flex size-7 items-center justify-center rounded-lg text-muted-foreground/60 transition-colors hover:bg-destructive/10 hover:text-destructive"
                              >
                                <Trash2 className="size-3.5" />
                              </button>
                            )}
                          </div>
                        </div>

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
                            <span className={labelCls}>Activity *</span>
                            <select
                              value={entry.projectActivityId || ""}
                              onChange={(e) =>
                                updateEntry(
                                  dayIndex,
                                  entryIndex,
                                  "projectActivityId",
                                  e.target.value || ""
                                )
                              }
                              disabled={!isEditable || !entry.projectId}
                              className={fieldCls}
                            >
                              <option value="">Select activity</option>
                              {projectActivities
                                .filter(
                                  (pa) => pa.projectId === entry.projectId
                                )
                                .map((pa) => (
                                  <option key={pa.id} value={pa.id}>
                                    {pa.name}
                                  </option>
                                ))}
                            </select>
                          </label>

                          {/* Billing Type */}
                          <label className="col-span-12 md:col-span-2">
                            <span className={labelCls}>Billing *</span>
                            <select
                              value={entry.billingType || "BILLABLE"}
                              onChange={(e) =>
                                updateEntry(
                                  dayIndex,
                                  entryIndex,
                                  "billingType",
                                  e.target.value
                                )
                              }
                              disabled={!isEditable}
                              className={fieldCls}
                            >
                              <option value="BILLABLE">Billable</option>
                              <option value="NON_BILLABLE">Non-Billable</option>
                            </select>
                          </label>

                          {/* Hours */}
                          <label className="col-span-12 md:col-span-2">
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
                          <label className="col-span-12 md:col-span-6">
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

                          {/* Location */}
                          <label className="col-span-4 md:col-span-2">
                            <span className={labelCls}>Location</span>
                            <select
                              value={entry.workLocationId || ""}
                              onChange={(e) =>
                                updateEntry(
                                  dayIndex,
                                  entryIndex,
                                  "workLocationId",
                                  e.target.value
                                )
                              }
                              disabled={!isEditable}
                              className={fieldCls}
                            >
                              <option value="" disabled>Select Location</option>
                              {locationOptions.map((lo) => (
                                <option key={lo.id} value={lo.id}>
                                  {lo.name}
                                </option>
                              ))}
                            </select>
                          </label>

                          {/* Shift */}
                          <label className="col-span-4 md:col-span-2">
                            <span className={labelCls}>Shift</span>
                            <select
                              value={entry.shiftId || ""}
                              onChange={(e) =>
                                updateEntry(
                                  dayIndex,
                                  entryIndex,
                                  "shiftId",
                                  e.target.value
                                )
                              }
                              disabled={!isEditable}
                              className={fieldCls}
                            >
                              <option value="" disabled>Select Shift</option>
                              {shiftOptions.map((so) => (
                                <option key={so.id} value={so.id}>
                                  {so.name}
                                </option>
                              ))}
                            </select>
                          </label>

                          {/* Category */}
                          <label className="col-span-4 md:col-span-2">
                            <span className={labelCls}>Category</span>
                            <select
                              value={entry.categoryId || ""}
                              onChange={(e) =>
                                updateEntry(
                                  dayIndex,
                                  entryIndex,
                                  "categoryId",
                                  e.target.value
                                )
                              }
                              disabled={!isEditable}
                              className={fieldCls}
                            >
                              <option value="" disabled>Select Category</option>
                              {categoryOptions.map((co) => (
                                <option key={co.id} value={co.id}>
                                  {co.name}
                                </option>
                              ))}
                            </select>
                          </label>
                        </div>
                      </div>
                    );
                  })}

                  {/* Empty / add states */}
                  {day.entries.length === 0 && (
                    <div className="flex flex-col items-center gap-1 py-6 text-center">
                      <span className="mb-1 flex size-10 items-center justify-center rounded-xl bg-muted text-muted-foreground">
                        <CalendarDays className="size-5" />
                      </span>
                      <p className="text-sm font-medium text-foreground">
                        {isWeekend
                          ? "Weekend — no entry required"
                          : "Nothing logged yet"}
                      </p>
                      {isEditable && (
                        <p className="text-xs text-muted-foreground">
                          Add an entry to log your hours for {dayName}.
                        </p>
                      )}
                    </div>
                  )}

                  {isEditable && (
                    <button
                      type="button"
                      onClick={() => addEntry(dayIndex)}
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-border py-2.5 text-xs font-medium text-primary transition-colors hover:border-primary/50 hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    >
                      <Plus className="size-3.5" />
                      Add entry
                    </button>
                  )}
                </div>
              )}
            </section>
          );
        })()}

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
                /{expectedHours}h
                {coveredHours > 0 && (
                  <span className="ml-1.5 text-muted-foreground/70">
                    ({workedHours}h worked + {coveredHours}h holiday / leave)
                  </span>
                )}
              </span>
              <button
                type="button"
                onClick={handleSuggest}
                disabled={isPending}
                title="Draft entries for empty working days using AI — you can edit before saving"
                className="inline-flex items-center gap-2 rounded-xl border border-primary/40 bg-primary/5 px-4 py-2.5 text-sm font-semibold text-primary transition-colors hover:bg-primary/10 active:translate-y-px disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isSuggesting ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Sparkles className="size-4" />
                )}
                {isSuggesting ? "Drafting…" : "Suggest with AI"}
              </button>
              <button
                type="button"
                onClick={handleSaveDraft}
                disabled={isPending}
                className="inline-flex items-center gap-2 rounded-xl border border-border px-4 py-2.5 text-sm font-semibold text-foreground transition-colors hover:bg-accent active:translate-y-px disabled:opacity-50"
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
                className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm shadow-primary/20 transition-all hover:shadow-md hover:shadow-primary/30 active:translate-y-px disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none"
              >
                <Send className="size-4" />
                Submit week
              </button>
            </div>
          </div>
        </div>
      ) : (
        !isEditable && (
          <div className="flex flex-col items-center gap-2 rounded-3xl border border-border bg-card p-7 text-center">
            <span className="flex size-11 items-center justify-center rounded-xl bg-success/12 text-success">
              {header.status === "APPROVED" ? (
                <CheckCircle2 className="size-5" />
              ) : (
                <Lock className="size-5" />
              )}
            </span>
            <p className="text-sm text-muted-foreground">
              This timesheet has been{" "}
              <span className="font-semibold text-foreground">
                {header.status.replace("_", " ").toLowerCase()}
              </span>
              {" "}and is now read-only.
            </p>
          </div>
        )
      )}
    </div>
  );
}
