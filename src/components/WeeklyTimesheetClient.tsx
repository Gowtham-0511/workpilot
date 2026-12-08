"use client";

import { useState, useTransition, useEffect, useMemo, useRef } from "react";
import { cn } from "@/lib/utils";
import {
  hasMetExpectedHours,
  MAX_HOURS_PER_DAY,
  roundHours,
  sanitizeHoursInput,
  validateDayWorkHours,
} from "@/lib/timesheets/calendar";
import {
  saveTimesheetDraft,
  submitTimesheet,
  getTimesheetForWeek,
  applyLeave,
  suggestTimesheetEntries,
  copyPreviousWeekTimesheet,
} from "@/actions/employee";
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Trash2,
  Save,
  Send,
  CalendarDays,
  AlertCircle,
  CheckCircle2,
  Loader2,
  Info,
  CalendarRange,
  CircleCheck,
  Lock,
  CalendarClock,
  Sparkles,
  Copy,
  Zap,
  UserCheck,
  User,
  Clock,
  MessageSquare,
  CheckCircle,
  XCircle,
  CornerUpLeft,
  History,
  Check,
  RotateCcw,
  AlertTriangle,
  ShieldAlert,
  ChevronDown,
  ChevronUp,
  Search,
  Filter,
  SlidersHorizontal,
  ChevronsLeft,
  ChevronsRight,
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
  isWeekend?: boolean;
  leaveHours?: number;
  isRestDay?: boolean;
  holidayName: string | null;
  isPreJoin?: boolean;
  isPostExit?: boolean;
  isBeforeAppStart?: boolean;
  entries: TimesheetEntry[];
}

export interface ApproverInfo {
  id: string;
  name: string;
  role: string;
  email?: string | null;
  status?: string;
  comments?: string | null;
  decidedAt?: string | null;
}

export interface TimelineItem {
  id: string;
  type:
    | "CREATED"
    | "SUBMITTED"
    | "APPROVED"
    | "REJECTED"
    | "RETURNED"
    | "COMMENT"
    | "LEAVE"
    | "LEAVE_APPROVED"
    | "LEAVE_CANCELLED"
    | "LEAVE_REJECTED";
  title: string;
  actor: string;
  timestamp: string;
  notes?: string | null;
}

export interface TimesheetHistoryItem {
  id: string;
  weekStart: string;
  weekEnd: string;
  expectedHours: number;
  submittedHours: number;
  coveredHours: number;
  status: string;
  submittedAt?: string | null;
}

interface TimesheetHeader {
  id: string;
  weekStart: string;
  weekEnd: string;
  expectedHours: number;
  submittedHours: number;
  status: string;
  submittedAt?: string | null;
}

interface ProjectOption {
  id: string;
  name: string;
  projectCode: string;
  deliveryManagerName?: string | null;
}

interface ProjectActivityOption {
  id: string;
  projectId: string;
  name: string;
  billingType: "BILLABLE" | "NON_BILLABLE";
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
  initialApprovers?: ApproverInfo[];
  initialTimeline?: TimelineItem[];
  history?: TimesheetHistoryItem[];
  allocatedProjects: ProjectOption[];
  projectActivities: ProjectActivityOption[];
  isBench: boolean;
  weeklyHours: number;
  workingHoursPerDay: number;
  allowOvertime?: boolean;
  weekendDays: string[];
  employeeId: string;
  leaveTypes: LeaveTypeOption[];
  shiftOptions: OptionItem[];
  locationOptions: OptionItem[];
  categoryOptions: OptionItem[];
  joiningDate?: string | null;
  exitDate?: string | null;
  timesheetStartDate?: string | null;
  aiSuggestionsEnabled?: boolean;
  copyPreviousWeekEnabled?: boolean;
  autoSaveEnabled?: boolean;
  autoSaveIntervalSeconds?: number;
}

// Internal row structure representing a weekly project activity line item
interface WeeklyGridRow {
  rowId: string;
  projectId: string;
  projectActivityId: string;
  billingType: "BILLABLE" | "NON_BILLABLE";
  workLocationId: string;
  shiftId: string;
  categoryId: string;
  // Day hours mapped by day index (0..6)
  dayHours: number[];
  // Day notes mapped by day index (0..6)
  dayNotes: string[];
}

// ─────────────────────────────────────────────────────────────────────────────
// Styling Constants
// ─────────────────────────────────────────────────────────────────────────────

const fieldCls =
  "w-full rounded-lg border border-input bg-background px-2 py-1 text-xs text-foreground transition focus:outline-none focus:ring-1 focus:ring-primary/50 disabled:cursor-not-allowed disabled:opacity-50";
const labelCls =
  "mb-1 block font-clock text-[0.56rem] font-medium uppercase tracking-[0.14em] text-muted-foreground";

function statusStyle(status: string) {
  switch (status) {
    case "SUBMITTED":
    case "PARTIALLY_APPROVED":
      return "bg-primary/12 text-primary border border-primary/20";
    case "APPROVED":
      return "bg-success/12 text-success border border-success/20";
    case "REJECTED":
    case "OVERDUE":
      return "bg-destructive/12 text-destructive border border-destructive/20";
    case "RETURNED":
      return "bg-warning/15 text-warning border border-warning/20";
    default:
      return "bg-muted text-muted-foreground border border-border";
  }
}

function getDayColumnMeta(day: TimesheetDay, weekendDays: string[]) {
  const dayName = new Date(day.workDate)
    .toLocaleDateString("en-US", { weekday: "long" })
    .toLowerCase();
  const isWeekend = day.isWeekend ?? weekendDays.includes(dayName);
  const isPreJoin = Boolean(day.isPreJoin);
  const isPostExit = Boolean(day.isPostExit);
  const isBeforeAppStart = Boolean(day.isBeforeAppStart);
  const isRestDay = Boolean(day.isRestDay);
  const isFullLeave = Boolean(day.isLeave && !isRestDay && day.expectedHours === 0);
  const isHalfDayLeave = Boolean(day.isLeave && !isRestDay && day.expectedHours > 0);
  const isWeekOff = isRestDay || isWeekend;
  const isBlocked =
    isRestDay || isFullLeave || isPreJoin || isPostExit || isBeforeAppStart;

  let headerBg = "";
  let cellBg = "";
  let footerBg = "";

  if (isPreJoin || isPostExit || isBeforeAppStart) {
    headerBg = "bg-muted/80 text-muted-foreground";
    cellBg = "bg-muted/70 opacity-60";
    footerBg = "bg-muted/80";
  } else if (isRestDay || isFullLeave) {
    headerBg = "bg-muted/90 text-muted-foreground";
    cellBg = "bg-muted/75 opacity-70";
    footerBg = "bg-muted/85";
  } else if (day.isHoliday) {
    headerBg = "bg-warning/15";
    cellBg = "bg-warning/[0.08]";
    footerBg = "bg-warning/12";
  } else if (isWeekend) {
    headerBg = "bg-muted/90 text-muted-foreground";
    cellBg = "bg-muted/65";
    footerBg = "bg-muted/80";
  }

  return {
    isWeekend,
    isPreJoin,
    isPostExit,
    isBeforeAppStart,
    isRestDay,
    isFullLeave,
    isHalfDayLeave,
    isWeekOff,
    isBlocked,
    headerBg,
    cellBg,
    footerBg,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Helper Functions to Map Between Backend Days and Weekly Grid Rows
// ─────────────────────────────────────────────────────────────────────────────

function buildGridRowsFromDays(
  days: TimesheetDay[],
  allocatedProjects: ProjectOption[],
  projectActivities: ProjectActivityOption[],
  locationOptions: OptionItem[],
  shiftOptions: OptionItem[],
  categoryOptions: OptionItem[],
  isBench: boolean
): WeeklyGridRow[] {
  const rowMap = new Map<string, WeeklyGridRow>();

  const defaultLocId =
    locationOptions.find((lo) => lo.code === "OFFSHORE")?.id ||
    locationOptions[0]?.id ||
    "";
  const defaultShiftId =
    shiftOptions.find((so) => so.code === "DAY")?.id ||
    shiftOptions[0]?.id ||
    "";
  const defaultCatId =
    categoryOptions.find(
      (co) => co.code === (isBench ? "BENCH" : "PROJECT_DELIVERY")
    )?.id ||
    categoryOptions[0]?.id ||
    "";

  // Scan all days and their entries to assemble unique weekly task rows
  days.forEach((day, dayIndex) => {
    day.entries.forEach((entry) => {
      const key = `${entry.projectId || "none"}|${entry.projectActivityId || "none"}|${entry.billingType || "BILLABLE"}`;
      if (!rowMap.has(key)) {
        const row: WeeklyGridRow = {
          rowId: `row-${Math.random().toString(36).substring(2, 9)}`,
          projectId: entry.projectId || "",
          projectActivityId: entry.projectActivityId || "",
          billingType: entry.billingType || "BILLABLE",
          workLocationId: entry.workLocationId || defaultLocId,
          shiftId: entry.shiftId || defaultShiftId,
          categoryId: entry.categoryId || defaultCatId,
          dayHours: [0, 0, 0, 0, 0, 0, 0],
          dayNotes: ["", "", "", "", "", "", ""],
        };
        rowMap.set(key, row);
      }

      const existingRow = rowMap.get(key)!;
      existingRow.dayHours[dayIndex] = entry.hours || 0;
      existingRow.dayNotes[dayIndex] = entry.description || "";
      if (entry.workLocationId) existingRow.workLocationId = entry.workLocationId;
      if (entry.shiftId) existingRow.shiftId = entry.shiftId;
      if (entry.categoryId) existingRow.categoryId = entry.categoryId;
    });
  });

  const rows = Array.from(rowMap.values());

  // If no rows exist yet, pre-populate one empty row with the employee's default project
  if (rows.length === 0 && allocatedProjects.length > 0) {
    const firstProj = allocatedProjects[0];
    const firstAct =
      projectActivities.find((pa) => pa.projectId === firstProj.id)?.id || "";
    rows.push({
      rowId: `row-${Math.random().toString(36).substring(2, 9)}`,
      projectId: firstProj.id,
      projectActivityId: firstAct,
      billingType: projectActivities.find((activity) => activity.id === firstAct)?.billingType ?? "BILLABLE",
      workLocationId: defaultLocId,
      shiftId: defaultShiftId,
      categoryId: defaultCatId,
      dayHours: [0, 0, 0, 0, 0, 0, 0],
      dayNotes: ["", "", "", "", "", "", ""],
    });
  }

  return rows;
}

// ─────────────────────────────────────────────────────────────────────────────
// Component
// ─────────────────────────────────────────────────────────────────────────────

export default function WeeklyTimesheetClient({
  initialHeader,
  initialDays,
  initialApprovers = [],
  initialTimeline = [],
  history = [],
  allocatedProjects,
  projectActivities,
  isBench,
  weeklyHours,
  workingHoursPerDay,
  allowOvertime: initialAllowOvertime = false,
  weekendDays,
  employeeId,
  leaveTypes,
  shiftOptions = [],
  locationOptions = [],
  categoryOptions = [],
  joiningDate = null,
  exitDate = null,
  timesheetStartDate = null,
  aiSuggestionsEnabled = true,
  copyPreviousWeekEnabled = true,
  autoSaveEnabled = true,
  autoSaveIntervalSeconds = 15,
}: WeeklyTimesheetClientProps) {
  const [header, setHeader] = useState<TimesheetHeader>(initialHeader);
  const [days, setDays] = useState<TimesheetDay[]>(initialDays);
  const [allowOvertime, setAllowOvertime] = useState<boolean>(initialAllowOvertime);
  const [approvers, setApprovers] = useState<ApproverInfo[]>(initialApprovers);
  const [timeline, setTimeline] = useState<TimelineItem[]>(initialTimeline);
  const [showTimeline, setShowTimeline] = useState(true);
  const [isPending, startTransition] = useTransition();

  const appStartDateObj = useMemo(() => {
    if (!timesheetStartDate) return null;
    const d = new Date(timesheetStartDate);
    return isNaN(d.getTime()) ? null : d;
  }, [timesheetStartDate]);

  const isWeekBeforeAppStart = useMemo(() => {
    if (!appStartDateObj) return false;
    return new Date(header.weekEnd) < appStartDateObj;
  }, [appStartDateObj, header.weekEnd]);

  const isPrevWeekDisabled = useMemo(() => {
    if (isPending) return true;
    if (!appStartDateObj) return false;
    const currentStart = new Date(header.weekStart);
    const prevWeekEnd = new Date(currentStart);
    prevWeekEnd.setDate(currentStart.getDate() - 1);
    prevWeekEnd.setHours(23, 59, 59, 999);
    return prevWeekEnd < appStartDateObj;
  }, [isPending, appStartDateObj, header.weekStart]);

  const isEditable =
    !isWeekBeforeAppStart &&
    (header.status === "DRAFT" ||
      header.status === "RETURNED" ||
      header.status === "OVERDUE" ||
      header.status === "REJECTED");

  // Weekly Grid Rows State
  const [gridRows, setGridRows] = useState<WeeklyGridRow[]>(() =>
    buildGridRowsFromDays(
      initialDays,
      allocatedProjects,
      projectActivities,
      locationOptions,
      shiftOptions,
      categoryOptions,
      isBench
    )
  );
  const [message, setMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const messageRef = useRef<HTMLDivElement | null>(null);
  const [savingIndicator, setSavingIndicator] = useState(false);
  const [autoSaveStatus, setAutoSaveStatus] = useState<"IDLE" | "SAVING" | "SAVED" | "ERROR">("IDLE");
  const [lastAutoSavedTime, setLastAutoSavedTime] = useState<string | null>(null);
  const [unrestoredBackup, setUnrestoredBackup] = useState<{
    timestamp: string;
    rows: WeeklyGridRow[];
  } | null>(null);

  const [isSuggesting, setIsSuggesting] = useState(false);
  const [copyModalOpen, setCopyModalOpen] = useState(false);
  const [copyMode, setCopyMode] = useState<"STRUCTURE_ONLY" | "STRUCTURE_AND_HOURS">("STRUCTURE_ONLY");
  const [isCopyPending, setIsCopyPending] = useState(false);

  // Leave request dialog states
  const [leaveModalOpen, setLeaveModalOpen] = useState(false);
  const [leaveTypeId, setLeaveTypeId] = useState("");
  const [leaveFromDate, setLeaveFromDate] = useState("");
  const [leaveToDate, setLeaveToDate] = useState("");
  const [leaveReason, setLeaveReason] = useState("");
  const [leaveError, setLeaveError] = useState<string | null>(null);
  const [leaveSuccess, setLeaveSuccess] = useState<string | null>(null);
  const [isLeavePending, startLeaveTransition] = useTransition();

  // History list state, filters & pagination
  const [historyList, setHistoryList] = useState<TimesheetHistoryItem[]>(history);
  const [historySearch, setHistorySearch] = useState("");
  const [historyStatusFilter, setHistoryStatusFilter] = useState<string>("ALL");
  const [historySortOrder, setHistorySortOrder] = useState<"newest" | "oldest">("newest");
  const [historyPage, setHistoryPage] = useState(1);
  const [historyPageSize, setHistoryPageSize] = useState(5);

  // Synchronize history if prop changes
  useEffect(() => {
    setHistoryList(history);
  }, [history]);

  // Storage key for local client draft recovery
  const localDraftStorageKey = useMemo(() => {
    return `workpilot_timesheet_draft_${employeeId}_${header.id}`;
  }, [employeeId, header.id]);

  // 1. Initial load: Check if there is an unsaved local backup that has more recent data
  useEffect(() => {
    if (!isEditable || typeof window === "undefined") return;

    try {
      const stored = localStorage.getItem(localDraftStorageKey);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed && Array.isArray(parsed.rows) && parsed.timestamp) {
          const sanitizedRows: WeeklyGridRow[] = parsed.rows
            .filter((r: unknown): r is Record<string, unknown> => Boolean(r && typeof r === "object"))
            .map((r: Record<string, unknown>, idx: number) => ({
              rowId: typeof r.rowId === "string" && r.rowId ? r.rowId : `restored-${idx}`,
              projectId: typeof r.projectId === "string" ? r.projectId : "",
              projectActivityId: typeof r.projectActivityId === "string" ? r.projectActivityId : "",
              billingType: r.billingType === "NON_BILLABLE" ? "NON_BILLABLE" : "BILLABLE",
              workLocationId: typeof r.workLocationId === "string" ? r.workLocationId : "",
              shiftId: typeof r.shiftId === "string" ? r.shiftId : "",
              categoryId: typeof r.categoryId === "string" ? r.categoryId : "",
              dayHours: Array.from({ length: 7 }, (_, i) =>
                sanitizeHoursInput(Array.isArray(r.dayHours) ? r.dayHours[i] : 0)
              ),
              dayNotes: Array.from({ length: 7 }, (_, i) =>
                Array.isArray(r.dayNotes) && typeof r.dayNotes[i] === "string" ? r.dayNotes[i] : ""
              ),
            }));

          const hasCurrentHours = gridRows.some((r) => r.dayHours.some((h) => h > 0));
          const hasStoredHours = sanitizedRows.some((r) => r.dayHours.some((h) => h > 0));

          if (hasStoredHours && !hasCurrentHours) {
            setUnrestoredBackup({
              timestamp: new Date(parsed.timestamp).toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
                month: "short",
                day: "numeric",
              }),
              rows: sanitizedRows,
            });
          }
        }
      }
    } catch (e) {
      console.error("Failed to read local timesheet backup:", e);
    }
  }, [header.id, isEditable, localDraftStorageKey]);

  // 2. Debounced Smart Auto-Save effect
  const isInitialMount = useRef(true);
  const isAutoSavingRef = useRef(false);
  const autoSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activeAutoSavePromiseRef = useRef<Promise<void> | null>(null);
  const isSubmittingRef = useRef(false);

  const cancelPendingAutoSave = async () => {
    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
      autoSaveTimerRef.current = null;
    }
    if (activeAutoSavePromiseRef.current) {
      try {
        await activeAutoSavePromiseRef.current;
      } catch {
        // Ignore background auto-save failure; manual save/submit will run cleanly next.
      }
    }
  };

  useEffect(() => {
    // Skip on first render
    if (isInitialMount.current) {
      isInitialMount.current = false;
      return;
    }

    if (!isEditable || isSubmittingRef.current) return;

    // Immediately cache in localStorage for disaster recovery / offline protection
    try {
      localStorage.setItem(
        localDraftStorageKey,
        JSON.stringify({
          timestamp: new Date().toISOString(),
          rows: gridRows,
        })
      );
    } catch (e) {
      console.warn("Could not write to localStorage:", e);
    }

    // If auto-save is turned off by admin, skip automated server background sync
    if (!autoSaveEnabled) {
      setAutoSaveStatus("IDLE");
      return;
    }

    // Do not auto-save to server if any day violates the configured daily limit
    const hasDailyLimitViolation = days.some((day, dayIndex) => {
      if (!day) return false;
      const isBlocked = Boolean(
        day.isPreJoin ||
          day.isPostExit ||
          day.isBeforeAppStart ||
          day.isRestDay ||
          (day.isLeave && day.expectedHours === 0)
      );
      const entryHours = gridRows.reduce(
        (sum, row) => sum + sanitizeHoursInput(row.dayHours[dayIndex]),
        0
      );
      return !validateDayWorkHours({
        entryHours,
        workingHoursPerDay,
        leaveHours: day.leaveHours ?? 0,
        allowOvertime,
        isBlocked,
      }).valid;
    });
    if (hasDailyLimitViolation) {
      setAutoSaveStatus("IDLE");
      return;
    }

    // Debounce server auto-save using admin-configured interval
    setAutoSaveStatus("SAVING");
    const delayMs = (autoSaveIntervalSeconds || 15) * 1000;
    const timer = setTimeout(() => {
      if (isAutoSavingRef.current || isSubmittingRef.current) return;
      isAutoSavingRef.current = true;

      const runAutoSave = (async () => {
        try {
          const entries = buildEntriesPayload();
          const result = await saveTimesheetDraft({
            timesheetHeaderId: header.id,
            entries,
          });

          if (result.success) {
            setAutoSaveStatus("SAVED");
            setLastAutoSavedTime(
              new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })
            );
          } else {
            setAutoSaveStatus("ERROR");
          }
        } catch (err) {
          console.error("Auto-save failed:", err);
          setAutoSaveStatus("ERROR");
        } finally {
          isAutoSavingRef.current = false;
          activeAutoSavePromiseRef.current = null;
        }
      })();

      activeAutoSavePromiseRef.current = runAutoSave;
    }, delayMs);

    autoSaveTimerRef.current = timer;

    return () => {
      clearTimeout(timer);
      if (autoSaveTimerRef.current === timer) {
        autoSaveTimerRef.current = null;
      }
    };
  }, [gridRows, days, header.id, isEditable, localDraftStorageKey, autoSaveEnabled, autoSaveIntervalSeconds, workingHoursPerDay, allowOvertime]);

  // Handler to restore recovered local backup
  const handleRestoreBackup = () => {
    if (unrestoredBackup && unrestoredBackup.rows) {
      setGridRows(unrestoredBackup.rows);
      setUnrestoredBackup(null);
      setMessage({
        type: "success",
        text: "Restored your unsaved draft session successfully.",
      });
      setTimeout(() => setMessage(null), 3500);
    }
  };

  // Handler to dismiss recovered local backup
  const handleDismissBackup = () => {
    try {
      localStorage.removeItem(localDraftStorageKey);
    } catch (e) {}
    setUnrestoredBackup(null);
  };

  // Filter & paginate history items
  const filteredHistory = useMemo(() => {
    let result = [...historyList];

    // Status filter
    if (historyStatusFilter !== "ALL") {
      result = result.filter((t) => t.status === historyStatusFilter);
    }

    // Search query filter (matches dates, month name, year, or formatted text)
    if (historySearch.trim()) {
      const q = historySearch.toLowerCase().trim();
      result = result.filter((t) => {
        const startStr = new Date(t.weekStart).toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
          year: "numeric",
        }).toLowerCase();
        const endStr = new Date(t.weekEnd).toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
          year: "numeric",
        }).toLowerCase();
        const fullMonth = new Date(t.weekStart).toLocaleDateString("en-US", {
          month: "long",
        }).toLowerCase();
        const statusStr = t.status.toLowerCase().replace("_", " ");
        return (
          startStr.includes(q) ||
          endStr.includes(q) ||
          fullMonth.includes(q) ||
          statusStr.includes(q) ||
          t.submittedHours.toString().includes(q)
        );
      });
    }

    // Sort order
    result.sort((a, b) => {
      const timeA = new Date(a.weekStart).getTime();
      const timeB = new Date(b.weekStart).getTime();
      return historySortOrder === "newest" ? timeB - timeA : timeA - timeB;
    });

    return result;
  }, [historyList, historyStatusFilter, historySearch, historySortOrder]);

  const totalHistoryPages = Math.max(1, Math.ceil(filteredHistory.length / historyPageSize));
  const currentHistoryPage = Math.min(historyPage, totalHistoryPages);

  const paginatedHistory = useMemo(() => {
    const start = (currentHistoryPage - 1) * historyPageSize;
    return filteredHistory.slice(start, start + historyPageSize);
  }, [filteredHistory, currentHistoryPage, historyPageSize]);

  // Reset grid when fresh week is loaded
  useEffect(() => {
    setGridRows(
      buildGridRowsFromDays(
        days,
        allocatedProjects,
        projectActivities,
        locationOptions,
        shiftOptions,
        categoryOptions,
        isBench
      )
    );
  }, [days, allocatedProjects, projectActivities, locationOptions, shiftOptions, categoryOptions, isBench]);

  // Leave modal initialization
  useEffect(() => {
    if (leaveTypes.length > 0 && !leaveTypeId) {
      setLeaveTypeId(leaveTypes[0].id);
    }
  }, [leaveTypes, leaveTypeId]);

  // ─────────────────────────────────────────────────────────────────────────
  // Calculated Column Totals & Summaries
  // ─────────────────────────────────────────────────────────────────────────

  // Compute total hours for each day of the week from the grid rows
  const dayLoggedHours = useMemo(() => {
    return [0, 1, 2, 3, 4, 5, 6].map((dayIndex) => {
      const day = days[dayIndex];
      if (!day) return 0;
      if (day.isPreJoin || day.isPostExit || day.isBeforeAppStart) {
        return 0;
      }
      const gridSum = roundHours(
        gridRows.reduce(
          (sum, row) => sum + sanitizeHoursInput(row.dayHours[dayIndex]),
          0
        )
      );
      // If user manually logs hours on a holiday, count the manual hours.
      // Otherwise if it's an unworked public holiday, credit standard holiday hours.
      const isWeekend =
        day.isWeekend ??
        weekendDays.includes(
          new Date(day.workDate)
            .toLocaleDateString("en-US", { weekday: "long" })
            .toLowerCase()
        );
      if (day.isHoliday && !isWeekend && gridSum === 0) {
        return roundHours(workingHoursPerDay);
      }
      return day.isRestDay
        ? 0
        : roundHours(gridSum + (day.leaveHours ?? (day.isLeave ? workingHoursPerDay : 0)));
    });
  }, [days, gridRows, weekendDays, workingHoursPerDay]);

  const totalWorkHours = useMemo(() => {
    return roundHours(
      days.reduce((weekSum, day, dayIndex) => {
        if (!day || day.isPreJoin || day.isPostExit || day.isBeforeAppStart || day.isRestDay || (day.isLeave && day.expectedHours === 0)) {
          return weekSum;
        }
        return (
          weekSum +
          gridRows.reduce(
            (sum, row) => sum + sanitizeHoursInput(row.dayHours[dayIndex]),
            0
          )
        );
      }, 0)
    );
  }, [days, gridRows]);

  const totalLoggedHours = useMemo(() => {
    return roundHours(dayLoggedHours.reduce((sum, h) => sum + h, 0));
  }, [dayLoggedHours]);

  const expectedHours = roundHours(header.expectedHours);
  const remainingHours = Math.max(0, roundHours(expectedHours - totalWorkHours));
  const weekPct =
    expectedHours > 0
      ? Math.min(100, Math.round((totalWorkHours / expectedHours) * 100))
      : 0;

  // Check validation per day with detailed explanation
  const dayValidations = useMemo(() => {
    return days.map((day, dayIndex) => {
      if (!day || day.isPreJoin || day.isPostExit || day.isRestDay || (day.isLeave && day.expectedHours === 0)) {
        return null;
      }
      const isWeekend =
        day.isWeekend ??
        weekendDays.includes(
          new Date(day.workDate)
            .toLocaleDateString("en-US", { weekday: "long" })
            .toLowerCase()
        );
      const entryHours = roundHours(
        gridRows.reduce(
          (sum, row) => sum + sanitizeHoursInput(row.dayHours[dayIndex]),
          0
        )
      );
      const logged = dayLoggedHours[dayIndex] ?? 0;
      const check = validateDayWorkHours({
        entryHours,
        workingHoursPerDay,
        leaveHours: day.leaveHours ?? 0,
        allowOvertime,
        isBlocked: false,
      });

      if (!check.valid) {
        return {
          type: "error" as const,
          message: `Max ${check.maxAllowed}h/day`,
          tooltip: check.errorMessage || `Logged ${entryHours.toFixed(1)}h exceeds max ${check.maxAllowed}h/day.`,
        };
      }
      if (check.isOvertime) {
        return {
          type: "overtime" as const,
          message: `+${check.overtimeHours.toFixed(1)}h OT`,
          tooltip: `Includes ${check.overtimeHours.toFixed(1)}h overtime (allowed up to ${check.maxAllowed}h/day).`,
        };
      }
      if (!isWeekend && !day.isHoliday && logged > 0 && logged < workingHoursPerDay) {
        const remaining = (workingHoursPerDay - logged).toFixed(1);
        return {
          type: "warning" as const,
          message: `${remaining}h remaining`,
          tooltip: `Logged ${logged.toFixed(1)}h out of target ${workingHoursPerDay}h (${remaining}h still needed to reach full day target).`,
        };
      }
      if (!isWeekend && !day.isHoliday && logged === 0) {
        return {
          type: "info" as const,
          message: `0h logged`,
          tooltip: `No hours logged for this standard working day (target: ${workingHoursPerDay}h).`,
        };
      }
      return null;
    });
  }, [days, gridRows, dayLoggedHours, workingHoursPerDay, weekendDays, allowOvertime]);

  // Comprehensive submission blockers list (shown proactively to the user)
  const submissionBlockers = useMemo(() => {
    if (!isEditable) return [];
    const blockers: { id: string; title: string; message: string; type: "error" | "warning" }[] = [];

    // 1. Missing hours vs expected weekly target
    if (!hasMetExpectedHours(totalWorkHours, expectedHours)) {
      blockers.push({
        id: "hours-shortage",
        type: "warning",
        title: "Target Hours Incomplete",
        message: `You have logged ${totalWorkHours.toFixed(1)}h of ${expectedHours}h (${Math.max(0, roundHours(expectedHours - totalWorkHours)).toFixed(1)}h remaining).`,
      });
    }

    // 2. Daily limits exceeded
    dayValidations.forEach((v, idx) => {
      const day = days[idx];
      if (!day) return;
      if (v?.type === "error") {
        const dayName = formatDate(day.workDate, "full");
        blockers.push({
          id: `daily-over-${idx}`,
          type: "error",
          title: `Daily Limit Exceeded on ${dayName}`,
          message: v.tooltip,
        });
      }
    });

    // 3. Unselected project, activity, or classifications in rows that have logged hours
    const hasDefaultLoc = Boolean(locationOptions[0]?.id);
    const hasDefaultShift = Boolean(shiftOptions[0]?.id);
    const hasDefaultCat = Boolean(categoryOptions[0]?.id);

    gridRows.forEach((r, rIdx) => {
      const rowHours = r.dayHours.reduce((sum, h) => sum + (Number(h) || 0), 0);
      if (rowHours > 0) {
        if (!r.projectId) {
          blockers.push({
            id: `row-missing-proj-${rIdx}`,
            type: "error",
            title: `Row #${rIdx + 1} Missing Project`,
            message: `Please assign a client project to row #${rIdx + 1} before submitting.`,
          });
        } else if (!r.projectActivityId) {
          blockers.push({
            id: `row-missing-act-${rIdx}`,
            type: "error",
            title: `Row #${rIdx + 1} Missing Activity`,
            message: `Please select an activity code for row #${rIdx + 1} before submitting.`,
          });
        } else if (
          (!r.workLocationId && !hasDefaultLoc) ||
          (!r.shiftId && !hasDefaultShift) ||
          (!r.categoryId && !hasDefaultCat)
        ) {
          blockers.push({
            id: `row-missing-meta-${rIdx}`,
            type: "error",
            title: `Row #${rIdx + 1} Missing Classification`,
            message: `Location, shift, and category options must be configured before submitting.`,
          });
        }
      }
    });

    return blockers;
  }, [isEditable, totalWorkHours, expectedHours, dayValidations, days, gridRows, locationOptions, shiftOptions, categoryOptions]);

  const hasDailyLimitErrors = dayValidations.some((v) => v?.type === "error");
  const hasValidationErrors = submissionBlockers.some((b) => b.type === "error");
  const canSubmit =
    isEditable &&
    hasMetExpectedHours(totalWorkHours, expectedHours) &&
    !hasValidationErrors;

  // ─────────────────────────────────────────────────────────────────────────
  // Dynamically compute approvers for the currently selected project rows
  // ─────────────────────────────────────────────────────────────────────────
  const activeApprovers = useMemo(() => {
    // If timesheet is submitted/approved/rejected, use the actual recorded approvers
    if (!isEditable && approvers.length > 0) {
      return approvers;
    }

    // In draft/editable mode: compute approver(s) for the projects that actually have logged hours or are in the matrix
    const selectedProjectIds = new Set(
      gridRows.map((r) => r.projectId).filter(Boolean)
    );

    const relevantProjects = allocatedProjects.filter((p) =>
      selectedProjectIds.has(p.id)
    );

    const approverMap = new Map<string, ApproverInfo>();

    relevantProjects.forEach((proj) => {
      if (proj.deliveryManagerName) {
        if (!approverMap.has(proj.deliveryManagerName)) {
          approverMap.set(proj.deliveryManagerName, {
            id: proj.id,
            name: proj.deliveryManagerName,
            role: `Workflow approvers (${proj.projectCode})`,
          });
        }
      }
    });

    // Fallback: if no project is selected yet, or no DM found, show default approvers
    if (approverMap.size === 0) {
      if (approvers.length > 0) {
        return approvers;
      }
      const firstProj = allocatedProjects[0];
      if (firstProj && firstProj.deliveryManagerName) {
        approverMap.set(firstProj.deliveryManagerName, {
          id: firstProj.id,
          name: firstProj.deliveryManagerName,
          role: `Workflow approvers (${firstProj.projectCode})`,
        });
      }
    }

    return Array.from(approverMap.values());
  }, [isEditable, approvers, gridRows, allocatedProjects]);

  // ─────────────────────────────────────────────────────────────────────────
  // Row Operations
  // ─────────────────────────────────────────────────────────────────────────

  const addGridRow = () => {
    const defaultProj = allocatedProjects[0];
    const defaultProjId = defaultProj?.id || "";
    const defaultActId =
      projectActivities.find((pa) => pa.projectId === defaultProjId)?.id || "";

    const defaultLocId =
      locationOptions.find((lo) => lo.code === "OFFSHORE")?.id ||
      locationOptions[0]?.id ||
      "";
    const defaultShiftId =
      shiftOptions.find((so) => so.code === "DAY")?.id ||
      shiftOptions[0]?.id ||
      "";
    const defaultCatId =
      categoryOptions.find(
        (co) => co.code === (isBench ? "BENCH" : "PROJECT_DELIVERY")
      )?.id ||
      categoryOptions[0]?.id ||
      "";

    const newRow: WeeklyGridRow = {
      rowId: `row-${Math.random().toString(36).substring(2, 9)}`,
      projectId: defaultProjId,
      projectActivityId: defaultActId,
      billingType: projectActivities.find((activity) => activity.id === defaultActId)?.billingType ?? "BILLABLE",
      workLocationId: defaultLocId,
      shiftId: defaultShiftId,
      categoryId: defaultCatId,
      dayHours: [0, 0, 0, 0, 0, 0, 0],
      dayNotes: ["", "", "", "", "", "", ""],
    };

    setGridRows([...gridRows, newRow]);
  };

  const removeGridRow = (index: number) => {
    const updated = gridRows.filter((_, i) => i !== index);
    setGridRows(updated);
  };

  const updateRowField = (
    rowIndex: number,
    field: keyof WeeklyGridRow,
    value: any
  ) => {
    const updated = [...gridRows];
    const row = { ...updated[rowIndex] };

    if (field === "projectId") {
      row.projectId = value;
      const firstAct =
        projectActivities.find((pa) => pa.projectId === value)?.id || "";
      row.projectActivityId = firstAct;
    } else {
      (row as any)[field] = value;
    }

    row.billingType = projectActivities.find((activity) => activity.id === row.projectActivityId)?.billingType ?? "BILLABLE";
    updated[rowIndex] = row;
    setGridRows(updated);
  };

  const updateDayHours = (
    rowIndex: number,
    dayIndex: number,
    hoursVal: number
  ) => {
    const updated = [...gridRows];
    const target = updated[rowIndex];
    if (!target) return;
    const row = { ...target };
    const newDayHours = [...row.dayHours];
    newDayHours[dayIndex] = sanitizeHoursInput(hoursVal);
    row.dayHours = newDayHours;
    updated[rowIndex] = row;
    setGridRows(updated);
  };

  const updateDayNote = (
    rowIndex: number,
    dayIndex: number,
    noteVal: string
  ) => {
    const updated = [...gridRows];
    const row = { ...updated[rowIndex] };
    const newDayNotes = [...row.dayNotes];
    newDayNotes[dayIndex] = noteVal;
    row.dayNotes = newDayNotes;
    updated[rowIndex] = row;
    setGridRows(updated);
  };

  // 1-Click: Copy Monday's hours & note across Tue-Fri
  const copyRowMonToFri = (rowIndex: number) => {
    const updated = [...gridRows];
    const row = { ...updated[rowIndex] };
    const monHours = row.dayHours[0] || workingHoursPerDay;
    const monNote = row.dayNotes[0] || "";

    const newHours = [...row.dayHours];
    const newNotes = [...row.dayNotes];

    for (let d = 0; d < 5; d++) {
      const day = days[d];
      if (day && !day.isPreJoin && !day.isPostExit && !day.isHoliday && !day.isRestDay && !(day.isLeave && day.expectedHours === 0)) {
        newHours[d] = Math.min(monHours, workingHoursPerDay - (day.leaveHours ?? 0));
        if (!newNotes[d]) newNotes[d] = monNote;
      }
    }

    row.dayHours = newHours;
    row.dayNotes = newNotes;
    updated[rowIndex] = row;
    setGridRows(updated);
    setMessage({
      type: "success",
      text: "Applied standard weekday hours for this row.",
    });
    setTimeout(() => setMessage(null), 2500);
  };

  // 1-Click: Auto-fill standard 8h/day across all active working days for the first project
  const handleAutoFillStandardWeek = () => {
    if (gridRows.length === 0) {
      addGridRow();
      return;
    }

    const updated = [...gridRows];
    const targetRow = { ...updated[0] };
    const newHours = [...targetRow.dayHours];

    for (let d = 0; d < 5; d++) {
      const day = days[d];
      if (day && !day.isPreJoin && !day.isPostExit && !day.isHoliday && !day.isRestDay && !(day.isLeave && day.expectedHours === 0)) {
        newHours[d] = workingHoursPerDay - (day.leaveHours ?? 0);
      }
    }

    targetRow.dayHours = newHours;
    updated[0] = targetRow;
    setGridRows(updated);
    setMessage({
      type: "success",
      text: `Auto-filled standard ${workingHoursPerDay}h/day across active working days!`,
    });
    setTimeout(() => setMessage(null), 3000);
  };

  // ─────────────────────────────────────────────────────────────────────────
  // Build Server Payload
  // ─────────────────────────────────────────────────────────────────────────

  const buildEntriesPayload = () => {
    const entries: {
      dayId: string;
      projectId: string;
      projectActivityId: string;
      billingType: "BILLABLE" | "NON_BILLABLE";
      hours: number;
      description: string;
      workLocationId: string;
      shiftId: string;
      categoryId: string;
      workItemId?: string | null;
    }[] = [];

    const defaultLocId =
      locationOptions.find((lo) => lo.code === "OFFSHORE")?.id ||
      locationOptions[0]?.id ||
      "";
    const defaultShiftId =
      shiftOptions.find((so) => so.code === "DAY")?.id ||
      shiftOptions[0]?.id ||
      "";
    const defaultCatId =
      categoryOptions.find(
        (co) => co.code === (isBench ? "BENCH" : "PROJECT_DELIVERY")
      )?.id ||
      categoryOptions[0]?.id ||
      "";

    days.forEach((day, dayIndex) => {
      // If day is blocked by full leave or holiday with no extra entries, don't generate entry payload
      if (day.isRestDay || (day.isLeave && day.expectedHours === 0)) return;

      gridRows.forEach((row) => {
        const hours = Number(row.dayHours[dayIndex]) || 0;
        const note = (row.dayNotes[dayIndex] || "").trim();

        if (hours > 0) {
          if (row.projectId && row.projectActivityId) {
            entries.push({
              dayId: day.id,
              projectId: row.projectId,
              projectActivityId: row.projectActivityId,
              billingType: projectActivities.find((activity) => activity.id === row.projectActivityId)?.billingType ?? "BILLABLE",
              hours: hours,
              description: note || "Weekly timesheet activity",
              workLocationId: row.workLocationId || defaultLocId,
              shiftId: row.shiftId || defaultShiftId,
              categoryId: row.categoryId || defaultCatId,
              workItemId: null,
            });
          }
        }
      });
    });

    return entries;
  };

  // ─────────────────────────────────────────────────────────────────────────
  // Week Navigation
  // ─────────────────────────────────────────────────────────────────────────

  const loadWeek = (isoDate?: string, options?: { preserveMessage?: boolean }) => {
    startTransition(async () => {
      try {
        const result = await getTimesheetForWeek(employeeId, isoDate);
        if (result.success && result.data) {
          setHeader(result.data.header);
          setDays(result.data.days);
          setAllowOvertime(Boolean(result.data.allowOvertime));
          if (result.data.designatedApprovers) {
            setApprovers(result.data.designatedApprovers);
          }
          if (result.data.timeline) {
            setTimeline(result.data.timeline);
          }
          if (!options?.preserveMessage) {
            setMessage(null);
          }
        } else {
          setMessage({
            type: "error",
            text: result.error || "Failed to load selected week.",
          });
        }
      } catch (err) {
        console.error("loadWeek error:", err);
        setMessage({
          type: "error",
          text: "Unable to load selected week. Please try again.",
        });
      }
    });
  };

  const navigateWeek = (direction: "prev" | "next") => {
    if (direction === "prev" && isPrevWeekDisabled) return;
    // Shift to midday of the target week so DST and browser/server timezone offsets
    // never land on the previous calendar day.
    const offsetDays = direction === "next" ? 7 : -7;
    const targetMs = new Date(header.weekStart).getTime() + offsetDays * 86400000 + 12 * 3600000;
    loadWeek(new Date(targetMs).toISOString());
  };

  const [mountNow] = useState(() => Date.now());
  const isCurrentWeek =
    mountNow >= new Date(header.weekStart).getTime() &&
    mountNow <= new Date(header.weekEnd).getTime();

  // ─────────────────────────────────────────────────────────────────────────
  // Save Draft & Submit Handlers
  // ─────────────────────────────────────────────────────────────────────────

  const handleSaveDraft = () => {
    setMessage(null);
    if (hasDailyLimitErrors) {
      const firstDailyError = dayValidations.find((v) => v?.type === "error");
      setMessage({
        type: "error",
        text: firstDailyError?.tooltip || "Resolve daily hour limit errors before saving.",
      });
      return;
    }

    setSavingIndicator(true);
    startTransition(async () => {
      try {
        await cancelPendingAutoSave();
        const entries = buildEntriesPayload();

        const result = await saveTimesheetDraft({
          timesheetHeaderId: header.id,
          entries,
        });

        if (result.success) {
          setMessage({ type: "success", text: "Weekly draft saved successfully." });
          setTimeout(() => setMessage(null), 3000);
          // Refresh week state so days & logged hours reflect the newly saved draft
          const fresh = await getTimesheetForWeek(employeeId, header.weekStart);
          if (fresh.success && fresh.data) {
            setHeader(fresh.data.header);
            setDays(fresh.data.days);
            setAllowOvertime(Boolean(fresh.data.allowOvertime));
            if (fresh.data.designatedApprovers) {
              setApprovers(fresh.data.designatedApprovers);
            }
            if (fresh.data.timeline) {
              setTimeline(fresh.data.timeline);
            }
          }
        } else {
          setMessage({
            type: "error",
            text: result.error || "Failed to save weekly draft.",
          });
        }
      } catch (err) {
        console.error("handleSaveDraft error:", err);
        setMessage({
          type: "error",
          text: "An unexpected error occurred while saving your draft. Please try again.",
        });
      } finally {
        setSavingIndicator(false);
      }
    });
  };

  const handleSuggest = () => {
    setMessage(null);
    setIsSuggesting(true);
    startTransition(async () => {
      try {
        const result = await suggestTimesheetEntries({
          timesheetHeaderId: header.id,
        });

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
            text: "No empty working days to fill — all working days already have hours.",
          });
          return;
        }

        // Map suggestions directly into gridRows state
        const defaultLocId =
          locationOptions.find((lo) => lo.code === "OFFSHORE")?.id ||
          locationOptions[0]?.id ||
          "";
        const defaultShiftId =
          shiftOptions.find((so) => so.code === "DAY")?.id ||
          shiftOptions[0]?.id ||
          "";
        const defaultCatId =
          categoryOptions.find(
            (co) => co.code === (isBench ? "BENCH" : "PROJECT_DELIVERY")
          )?.id ||
          categoryOptions[0]?.id ||
          "";

        const updatedRows = [...gridRows];

        suggestions.forEach((sugDay) => {
          const dayIdx = days.findIndex((d) => d.id === sugDay.dayId);
          if (dayIdx < 0) return;

          sugDay.entries.forEach((sugEntry) => {
            let targetRow = updatedRows.find(
              (r) =>
                r.projectId === sugEntry.projectId &&
                r.projectActivityId === sugEntry.projectActivityId
            );

            if (!targetRow) {
              targetRow = {
                rowId: `row-${Math.random().toString(36).substring(2, 9)}`,
                projectId: sugEntry.projectId,
                projectActivityId: sugEntry.projectActivityId,
                billingType: sugEntry.billingType || "BILLABLE",
                workLocationId: defaultLocId,
                shiftId: defaultShiftId,
                categoryId: defaultCatId,
                dayHours: [0, 0, 0, 0, 0, 0, 0],
                dayNotes: ["", "", "", "", "", "", ""],
              };
              updatedRows.push(targetRow);
            }

            targetRow.dayHours[dayIdx] = sanitizeHoursInput(sugEntry.hours);
            targetRow.dayNotes[dayIdx] = sugEntry.description || "";
          });
        });

        setGridRows(updatedRows);

        setMessage({
          type: "success",
          text: `${aiEnabled ? "AI-drafted" : "Drafted"} ${filledDays} day(s) into your weekly matrix. You can review or save draft.`,
        });
      } catch (err) {
        console.error("handleSuggest error:", err);
        setMessage({
          type: "error",
          text: "Unable to generate suggestions right now. Please try again.",
        });
      } finally {
        setIsSuggesting(false);
      }
    });
  };

  const handleCopyPreviousWeek = (selectedMode: "STRUCTURE_ONLY" | "STRUCTURE_AND_HOURS") => {
    setMessage(null);
    setIsCopyPending(true);
    startTransition(async () => {
      try {
        const result = await copyPreviousWeekTimesheet({
          timesheetHeaderId: header.id,
          mode: selectedMode,
        });
        setCopyModalOpen(false);

        if (!result.success || !result.data) {
          setMessage({
            type: "error",
            text: result.error || "Failed to copy previous week timesheet.",
          });
          return;
        }

        const { rows, copiedRowsCount, previousWeekRange } = result.data;
        setGridRows(rows);

        setMessage({
          type: "success",
          text: `Successfully imported ${copiedRowsCount} project activity row(s) from previous week (${previousWeekRange}).`,
        });
        setTimeout(() => setMessage(null), 5000);
      } catch (err) {
        console.error("handleCopyPreviousWeek error:", err);
        setCopyModalOpen(false);
        setMessage({
          type: "error",
          text: "Unable to copy previous week timesheet. Please try again.",
        });
      } finally {
        setIsCopyPending(false);
      }
    });
  };

  const showErrorMessage = (text: string) => {
    setMessage({ type: "error", text });
    requestAnimationFrame(() => {
      messageRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
  };

  const handleSubmit = () => {
    setMessage(null);
    if (hasDailyLimitErrors) {
      const firstDailyError = dayValidations.find((v) => v?.type === "error");
      showErrorMessage(
        firstDailyError?.tooltip || "Resolve daily hour limit errors before submitting."
      );
      return;
    }

    isSubmittingRef.current = true;
    startTransition(async () => {
      try {
        await cancelPendingAutoSave();
        const entries = buildEntriesPayload();

        const saveResult = await saveTimesheetDraft({
          timesheetHeaderId: header.id,
          entries,
        });

        if (!saveResult.success) {
          showErrorMessage(
            saveResult.error || "Could not save your timesheet before submitting. Please check your entries and try again."
          );
          return;
        }

        const submitResult = await submitTimesheet(header.id);
        if (submitResult.success) {
          try {
            localStorage.removeItem(localDraftStorageKey);
          } catch {
            // ignore storage cleanup errors
          }
          setAutoSaveStatus("IDLE");
          setHeader({ ...header, status: "SUBMITTED" });
          setMessage({
            type: "success",
            text: "Weekly timesheet submitted for approval.",
          });
          loadWeek(header.weekStart, { preserveMessage: true });
        } else {
          showErrorMessage(
            submitResult.error || "Could not submit your weekly timesheet. Please verify your entries and try again."
          );
        }
      } catch (err) {
        console.error("handleSubmit error:", err);
        showErrorMessage(
          "An unexpected error occurred while submitting your timesheet. Please try again."
        );
      } finally {
        isSubmittingRef.current = false;
      }
    });
  };

  // Leave Request Submission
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
      try {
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
      } catch (err) {
        console.error("handleLeaveSubmit error:", err);
        setLeaveError("An unexpected error occurred while applying for leave.");
      }
    });
  };

  const formatDate = (
    dateStr: string,
    format: "short" | "day" | "full" = "short"
  ) => {
    if (!dateStr) return "—";
    const date = new Date(dateStr);
    if (isNaN(date.getTime())) return "—";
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

  return (
    <div className="space-y-6">
      {/* Draft Recovery Notification Banner */}
      {unrestoredBackup && (
        <div
          role="alert"
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-primary/40 bg-primary/8 p-4 text-xs text-foreground shadow-md animate-in fade-in slide-in-from-top-2 duration-300"
        >
          <div className="flex items-start sm:items-center gap-3">
            <div className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary">
              <RotateCcw className="size-4 animate-spin-slow" />
            </div>
            <div>
              <p className="font-bold text-foreground">
                Unsaved Draft Session Recovered ({unrestoredBackup.timestamp})
              </p>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                We found local modifications from an earlier tab or session that were not submitted. Would you like to restore them?
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
            <button
              type="button"
              onClick={handleDismissBackup}
              className="rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground transition cursor-pointer"
            >
              Dismiss
            </button>
            <button
              type="button"
              onClick={handleRestoreBackup}
              className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-1.5 text-xs font-semibold text-primary-foreground shadow hover:shadow-md transition cursor-pointer"
            >
              <Check className="size-3.5" />
              Restore Draft
            </button>
          </div>
        </div>
      )}

      {/* Alert toast */}
      {message && (
        <div
          ref={messageRef}
          role={message.type === "error" ? "alert" : "status"}
          aria-live={message.type === "error" ? "assertive" : "polite"}
          className={cn(
            "flex items-center gap-2.5 rounded-xl border p-3.5 text-sm animate-in fade-in slide-in-from-top-1 duration-200",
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

      {/* Go-Live start date notice if viewing cutover or pre-start period */}
      {isWeekBeforeAppStart && (
        <div className="flex items-center gap-2.5 rounded-2xl border border-warning/30 bg-warning/10 p-4 text-xs text-warning">
          <Info className="size-4 shrink-0" />
          <span>
            This timesheet period is prior to the application start date ({new Date(timesheetStartDate!).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}). Timesheet clocking and submissions are disabled for this period.
          </span>
        </div>
      )}

      {/* ── Top Week Navigation & Overview Bar ──────────────────────────── */}
      <section className="wp-rise rounded-3xl border border-border bg-card p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          {/* Week Selector */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => navigateWeek("prev")}
              disabled={isPrevWeekDisabled}
              title={isPrevWeekDisabled ? "Cannot navigate prior to application start date" : "Previous week"}
              aria-label="Previous week"
              className="inline-flex size-9 items-center justify-center rounded-xl border border-border text-muted-foreground transition hover:border-primary/40 hover:bg-accent hover:text-foreground disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <ChevronLeft className="size-4" />
            </button>
            <div className="min-w-[13rem] text-center">
              <h2 className="font-display text-base font-bold tracking-tight text-foreground">
                {formatDate(header.weekStart)} – {formatDate(header.weekEnd)}
              </h2>
              <p className="font-clock text-[0.62rem] uppercase tracking-[0.16em] text-muted-foreground">
                {new Date(header.weekStart).getFullYear()}
                {isCurrentWeek ? " · Current Week" : ""}
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigateWeek("next")}
              disabled={isPending}
              aria-label="Next week"
              className="inline-flex size-9 items-center justify-center rounded-xl border border-border text-muted-foreground transition hover:border-primary/40 hover:bg-accent hover:text-foreground disabled:opacity-50"
            >
              <ChevronRight className="size-4" />
            </button>
          </div>

          {/* Week Stats Summary */}
          <div className="flex items-center gap-6 rounded-2xl bg-muted/30 px-4 py-2 border border-border/60">
            <div>
              <p className="font-clock text-[0.52rem] font-medium uppercase tracking-[0.14em] text-muted-foreground">
                Target
              </p>
              <p className="font-clock text-sm font-bold tabular-nums text-foreground">
                {expectedHours}h
              </p>
            </div>
            <span className="h-6 w-px bg-border" />
            <div>
              <p className="font-clock text-[0.52rem] font-medium uppercase tracking-[0.14em] text-muted-foreground">
                Total Logged
              </p>
              <p
                className={cn(
                  "font-clock text-sm font-bold tabular-nums",
                  totalLoggedHours >= expectedHours
                    ? "text-success"
                    : "text-primary"
                )}
              >
                {totalLoggedHours.toFixed(1)}h
              </p>
            </div>
            <span className="h-6 w-px bg-border" />
            <div>
              <p className="font-clock text-[0.52rem] font-medium uppercase tracking-[0.14em] text-muted-foreground">
                Remaining
              </p>
              <p
                className={cn(
                  "font-clock text-sm font-bold tabular-nums",
                  remainingHours > 0 ? "text-warning" : "text-success"
                )}
              >
                {remainingHours.toFixed(1)}h
              </p>
            </div>
          </div>

          {/* Quick Actions & Status */}
          <div className="flex flex-wrap items-center gap-2.5">
            {isPending && (
              <Loader2 className="size-4 animate-spin text-primary" />
            )}

            {isEditable && (
              <button
                type="button"
                onClick={handleAutoFillStandardWeek}
                title={`Fill ${workingHoursPerDay} hours for each active working day in 1 click`}
                className="inline-flex items-center gap-1.5 rounded-xl border border-primary/40 bg-primary/10 px-3 py-1.5 font-clock text-[0.62rem] font-bold uppercase tracking-[0.1em] text-primary transition hover:bg-primary/20 shadow-sm"
              >
                <Zap className="size-3.5 text-primary" />
                Fill Standard Week ({expectedHours}h)
              </button>
            )}

            {/* Request Leave Modal */}
            <Dialog open={leaveModalOpen} onOpenChange={setLeaveModalOpen}>
              <DialogTrigger asChild>
                <button
                  type="button"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-border px-3 py-1.5 font-clock text-[0.62rem] font-medium uppercase tracking-[0.14em] text-muted-foreground transition hover:border-primary/40 hover:text-foreground"
                >
                  <CalendarClock className="size-3.5 text-primary" />
                  Leave Request
                </button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-[425px]">
                <DialogHeader>
                  <DialogTitle className="flex items-center gap-2 text-foreground">
                    <CalendarClock className="size-5 text-primary" />
                    Request Time Off
                  </DialogTitle>
                  <DialogDescription>
                    Approved leaves will automatically appear on your weekly
                    timesheet.
                  </DialogDescription>
                </DialogHeader>

                <div className="grid gap-3 py-3">
                  {(leaveSuccess || leaveError) && (
                    <div
                      className={cn(
                        "flex items-center gap-2 rounded-xl border p-3 text-xs",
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

                  <div>
                    <span className={labelCls}>Leave type *</span>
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

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <span className={labelCls}>From *</span>
                      <input
                        type="date"
                        value={leaveFromDate}
                        onChange={(e) => setLeaveFromDate(e.target.value)}
                        className={fieldCls}
                      />
                    </div>
                    <div>
                      <span className={labelCls}>To *</span>
                      <input
                        type="date"
                        value={leaveToDate}
                        min={leaveFromDate}
                        onChange={(e) => setLeaveToDate(e.target.value)}
                        className={fieldCls}
                      />
                    </div>
                  </div>

                  {leaveTotalDays > 0 && (
                    <div className="flex items-center gap-2 rounded-xl border border-primary/20 bg-primary/5 px-3 py-2 text-xs text-primary">
                      <CalendarDays className="size-4 shrink-0" />
                      <span className="font-clock tabular-nums font-bold">
                        {leaveTotalDays} working day
                        {leaveTotalDays > 1 ? "s" : ""}
                      </span>
                    </div>
                  )}

                  <div>
                    <span className={labelCls}>Reason</span>
                    <textarea
                      value={leaveReason}
                      onChange={(e) => setLeaveReason(e.target.value)}
                      rows={2}
                      placeholder="Optional note for approver..."
                      className={cn(fieldCls, "resize-none")}
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-2.5 border-t border-border pt-3">
                  <button
                    type="button"
                    onClick={() => {
                      resetLeaveForm();
                      setLeaveModalOpen(false);
                    }}
                    className="rounded-xl border border-border px-3.5 py-1.5 text-xs text-foreground hover:bg-accent"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleLeaveSubmit}
                    disabled={isLeavePending || leaveTotalDays <= 0}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-1.5 text-xs font-semibold text-primary-foreground shadow-sm hover:shadow"
                  >
                    {isLeavePending ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <Send className="size-3.5" />
                    )}
                    Submit
                  </button>
                </div>
              </DialogContent>
            </Dialog>

            {!isCurrentWeek && (
              <button
                type="button"
                onClick={() => loadWeek()}
                disabled={isPending}
                className="inline-flex items-center gap-1.5 rounded-xl border border-border px-3 py-1.5 font-clock text-[0.62rem] font-medium uppercase tracking-[0.14em] text-muted-foreground transition hover:border-primary/40 hover:text-foreground"
              >
                <CalendarRange className="size-3.5" />
                This week
              </button>
            )}

            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-clock text-[0.62rem] font-bold uppercase tracking-[0.12em]",
                statusStyle(header.status)
              )}
            >
              <span className="size-1.5 rounded-full bg-current opacity-70" />
              {header.status.replace("_", " ")}
            </span>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="mt-4 flex items-center gap-3">
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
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
          <span className="font-clock text-xs font-bold tabular-nums text-foreground">
            {weekPct}%
          </span>
        </div>

        {/* ── Approvers & Timeline Quick Overview Bar ─────────────────────── */}
        <div className="mt-4 pt-4 border-t border-border/60 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="flex items-center gap-1.5 font-clock text-[0.62rem] font-bold uppercase tracking-[0.14em] text-muted-foreground">
              <UserCheck className="size-3.5 text-primary" />
              Approvers:
            </span>
            {activeApprovers.length > 0 ? (
              activeApprovers.map((appr, idx) => (
                <span
                  key={`appr-${appr.id || 'approver'}-${idx}`}
                  className="inline-flex items-center gap-1.5 rounded-full bg-muted/60 border border-border/80 px-2.5 py-0.5 text-xs text-foreground"
                >
                  <span className="size-1.5 rounded-full bg-primary" />
                  <span className="font-medium">{appr.name}</span>
                  <span className="text-[0.65rem] text-muted-foreground">({appr.role})</span>
                  {appr.status && (
                    <span
                      className={cn(
                        "ml-1 rounded px-1.5 py-0.2 font-clock text-[0.55rem] font-bold uppercase",
                        appr.status === "APPROVED"
                          ? "bg-success/15 text-success"
                          : appr.status === "REJECTED"
                          ? "bg-destructive/15 text-destructive"
                          : "bg-warning/15 text-warning"
                      )}
                    >
                      {appr.status}
                    </span>
                  )}
                </span>
              ))
            ) : (
              <span className="text-xs text-muted-foreground italic">
                Direct Reporting Manager / Project Delivery Manager
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => setShowTimeline((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border/80 bg-background/50 px-3 py-1 text-xs font-medium text-muted-foreground hover:text-foreground hover:border-primary/40 transition"
          >
            <Clock className="size-3.5 text-primary" />
            <span>Activity Timeline</span>
            <span className="rounded-full bg-primary/10 px-1.5 py-0.2 text-[0.62rem] font-bold text-primary">
              {timeline.length}
            </span>
            {showTimeline ? (
              <ChevronUp className="size-3.5" />
            ) : (
              <ChevronDown className="size-3.5" />
            )}
          </button>
        </div>

        {/* ── Expandable Timeline Stream ──────────────────────────────────── */}
        {showTimeline && (
          <div className="mt-4 pt-4 border-t border-border/60 animate-in fade-in slide-in-from-top-2 duration-200">
            <div className="relative pl-6 space-y-4 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-border">
              {timeline.length === 0 ? (
                <p className="text-xs text-muted-foreground italic">
                  No activity recorded for this timesheet yet.
                </p>
              ) : (
                timeline.map((item) => {
                  const isAppr = item.type === "APPROVED" || item.type === "LEAVE_APPROVED";
                  const isRej = item.type === "REJECTED" || item.type === "LEAVE_REJECTED";
                  const isSub = item.type === "SUBMITTED";
                  const isCmt = item.type === "COMMENT";
                  const isLeave = item.type === "LEAVE";
                  const isLeaveCanc = item.type === "LEAVE_CANCELLED";

                  return (
                    <div key={item.id} className="relative group flex flex-col gap-0.5">
                      {/* Timeline node icon */}
                      <span
                        className={cn(
                          "absolute -left-6 top-0.5 flex size-5 items-center justify-center rounded-full ring-4 ring-card",
                          isAppr
                            ? "bg-success text-white"
                            : isRej
                            ? "bg-destructive text-white"
                            : isSub
                            ? "bg-primary text-primary-foreground"
                            : isLeave
                            ? "bg-amber-500 text-white"
                            : isLeaveCanc
                            ? "bg-muted-foreground text-white"
                            : isCmt
                            ? "bg-warning text-white"
                            : "bg-muted-foreground/30 text-foreground"
                        )}
                      >
                        {isAppr ? (
                          <CheckCircle className="size-3" />
                        ) : isRej ? (
                          <XCircle className="size-3" />
                        ) : isSub ? (
                          <Send className="size-2.5" />
                        ) : isLeave ? (
                          <CalendarDays className="size-2.5" />
                        ) : isLeaveCanc ? (
                          <CornerUpLeft className="size-2.5" />
                        ) : isCmt ? (
                          <MessageSquare className="size-2.5" />
                        ) : (
                          <Clock className="size-2.5" />
                        )}
                      </span>

                      {/* Header line */}
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold text-foreground">
                          {item.title}
                        </span>
                        <span className="text-[0.68rem] text-muted-foreground">
                          by <span className="font-medium text-foreground">{item.actor}</span>
                        </span>
                        <span className="font-clock text-[0.65rem] text-muted-foreground/70">
                          {new Date(item.timestamp).toLocaleString("en-US", {
                            month: "short",
                            day: "numeric",
                            hour: "numeric",
                            minute: "2-digit",
                          })}
                        </span>
                      </div>

                      {/* Notes / remarks */}
                      {item.notes && (
                        <p className="text-xs text-muted-foreground bg-muted/30 rounded-lg px-2.5 py-1.5 mt-0.5 border border-border/50 max-w-2xl">
                          {item.notes}
                        </p>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}
      </section>

      {/* ── High-Efficiency Weekly Timesheet Grid ───────────────────────── */}
      <section className="wp-rise rounded-3xl border border-border bg-card shadow-sm overflow-hidden">
        {/* Proactive Validation Banner (Displays before submission if issues exist) */}
        {isEditable && submissionBlockers.length > 0 && (
          <div className="border-b border-border/70 bg-muted/25 px-5 py-3.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                {hasValidationErrors ? (
                  <span className="flex size-6 items-center justify-center rounded-lg bg-destructive/12 text-destructive">
                    <ShieldAlert className="size-3.5" />
                  </span>
                ) : (
                  <span className="flex size-6 items-center justify-center rounded-lg bg-warning/12 text-warning">
                    <AlertTriangle className="size-3.5" />
                  </span>
                )}
                <div>
                  <h4 className="text-xs font-bold text-foreground">
                    {hasValidationErrors
                      ? `${submissionBlockers.filter((b) => b.type === "error").length} Action Item(s) Required Before Submission`
                      : "Weekly Hours Pending Completion"}
                  </h4>
                  <p className="text-[11px] text-muted-foreground">
                    {hasValidationErrors
                      ? "Resolve daily limits or missing activity classifications to enable weekly submission."
                      : `Log ${Math.max(0, roundHours(expectedHours - totalWorkHours)).toFixed(1)}h more to reach your ${expectedHours}h standard weekly target.`}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 self-end sm:self-auto">
                {submissionBlockers.map((blocker) => (
                  <span
                    key={blocker.id}
                    title={blocker.message}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[0.68rem] font-medium transition cursor-help",
                      blocker.type === "error"
                        ? "border-destructive/30 bg-destructive/8 text-destructive"
                        : "border-warning/30 bg-warning/8 text-warning"
                    )}
                  >
                    <span className="size-1.5 rounded-full bg-current" />
                    <span className="font-semibold">{blocker.title}</span>
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 p-5 border-b border-border bg-card/60">
          <div>
            <h3 className="font-display text-base font-bold text-foreground flex items-center gap-2">
              <CalendarDays className="size-4 text-primary" />
              Weekly Timesheet Matrix
            </h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              Enter hours and notes directly in the row for each day of the week.
            </p>
          </div>

          {isEditable && (
            <button
              type="button"
              onClick={addGridRow}
              className="inline-flex items-center gap-1.5 rounded-xl bg-primary/10 border border-primary/30 px-3.5 py-1.5 text-xs font-semibold text-primary transition hover:bg-primary/20 shadow-sm"
            >
              <Plus className="size-3.5" />
              Add Project Row
            </button>
          )}
        </div>

        {/* Table Container with Custom Sleek Scrollbar */}
        <div className="overflow-x-auto wp-scroll pb-1">
          <table className="w-full text-left border-collapse min-w-[1100px]">
            <thead>
              <tr className="border-b border-border bg-muted/40 font-clock text-[0.62rem] font-bold uppercase tracking-wider text-muted-foreground">
                <th className="py-2.5 px-2.5 w-[160px]">Project</th>
                <th className="py-2.5 px-2.5 w-[140px]">Activity</th>
                <th className="py-2.5 px-1.5 w-[75px]">Location</th>
                <th className="py-2.5 px-1.5 w-[70px]">Shift</th>
                <th className="py-2.5 px-1.5 w-[75px]">Billing</th>

                {/* 7 Days Headers */}
                {days.map((day) => {
                  const dayShort = new Date(day.workDate).toLocaleDateString(
                    "en-US",
                    { weekday: "short" }
                  );
                  const dateNum = new Date(day.workDate).getDate();
                  const col = getDayColumnMeta(day, weekendDays);
                  const isToday =
                    new Date(day.workDate).toDateString() ===
                    new Date(mountNow).toDateString();

                  return (
                    <th
                      key={day.id}
                      className={cn(
                        "py-3 px-2 text-center w-[110px] border-l border-border/50",
                        col.headerBg,
                        isToday && !col.isWeekOff && !day.isHoliday
                          ? "bg-primary/5 text-primary"
                          : ""
                      )}
                    >
                      <div className="flex flex-col items-center">
                        <span className="flex items-center gap-1">
                          {dayShort}
                          {isToday && (
                            <span className="size-1.5 rounded-full bg-primary inline-block" />
                          )}
                        </span>
                        <span className="text-[0.6rem] font-normal opacity-75">
                          {dateNum}
                        </span>
                        {col.isPreJoin && (
                          <span className="mt-0.5 rounded px-1.5 py-0.2 text-[0.52rem] bg-muted text-muted-foreground border border-border truncate max-w-[90px]">
                            Pre-join
                          </span>
                        )}
                        {col.isPostExit && (
                          <span className="mt-0.5 rounded px-1.5 py-0.2 text-[0.52rem] bg-muted text-muted-foreground border border-border truncate max-w-[90px]">
                            Post-exit
                          </span>
                        )}
                        {col.isBeforeAppStart && (
                          <span className="mt-0.5 rounded px-1.5 py-0.2 text-[0.52rem] bg-muted text-muted-foreground border border-border truncate max-w-[90px]">
                            Pre-launch
                          </span>
                        )}
                        {day.isHoliday && (
                          <span
                            title={day.holidayName || "Public Holiday"}
                            className="mt-0.5 rounded px-1.5 py-0.2 text-[0.52rem] font-semibold bg-warning/20 text-warning border border-warning/30 truncate max-w-[90px]"
                          >
                            Holiday
                          </span>
                        )}
                        {col.isRestDay && (
                          <span className="mt-0.5 rounded px-1.5 py-0.2 text-[0.52rem] font-semibold bg-secondary text-muted-foreground border border-border truncate max-w-[90px]">
                            Week Off
                          </span>
                        )}
                        {!col.isRestDay && !day.isHoliday && col.isWeekend && (
                          <span className="mt-0.5 rounded px-1.5 py-0.2 text-[0.52rem] font-semibold bg-secondary text-muted-foreground border border-border truncate max-w-[90px]">
                            Week Off
                          </span>
                        )}
                        {!col.isRestDay && day.isLeave && (
                          <span className="mt-0.5 rounded px-1.5 py-0.2 text-[0.52rem] font-semibold bg-primary/15 text-primary border border-primary/25 truncate max-w-[90px]">
                            {col.isHalfDayLeave ? "Half Day" : "Leave"}
                          </span>
                        )}
                      </div>
                    </th>
                  );
                })}

                <th className="py-3 px-3 text-center w-[75px] border-l border-border/60">
                  Total
                </th>
                <th className="py-3 px-2 text-right w-[70px]">Actions</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-border">
              {gridRows.map((row, rIdx) => {
                const rowTotalHours = row.dayHours.reduce(
                  (sum, h) => sum + (Number(h) || 0),
                  0
                );

                return (
                  <tr
                    key={row.rowId || rIdx}
                    className="group hover:bg-muted/15 transition-colors"
                  >
                    {/* Project */}
                    <td className="py-2 px-2.5">
                      <select
                        value={row.projectId}
                        onChange={(e) =>
                          updateRowField(rIdx, "projectId", e.target.value)
                        }
                        disabled={!isEditable}
                        title={
                          allocatedProjects.find((p) => p.id === row.projectId)
                            ?.name || "Select Project"
                        }
                        className={cn(fieldCls, "font-medium text-xs py-1")}
                      >
                        <option value="">Select Project</option>
                        {allocatedProjects.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                    </td>

                    {/* Activity */}
                    <td className="py-2 px-2.5">
                      <select
                        value={row.projectActivityId}
                        onChange={(e) =>
                          updateRowField(
                            rIdx,
                            "projectActivityId",
                            e.target.value
                          )
                        }
                        disabled={!isEditable || !row.projectId}
                        title={
                          projectActivities.find(
                            (pa) => pa.id === row.projectActivityId
                          )?.name || "Select Activity"
                        }
                        className={cn(fieldCls, "text-xs py-1")}
                      >
                        <option value="">Select Activity</option>
                        {projectActivities
                          .filter((pa) => pa.projectId === row.projectId)
                          .map((pa) => (
                            <option key={pa.id} value={pa.id}>
                              {pa.name}
                            </option>
                          ))}
                      </select>
                    </td>

                    {/* Location */}
                    <td className="py-2 px-1.5">
                      <select
                        value={row.workLocationId}
                        onChange={(e) =>
                          updateRowField(rIdx, "workLocationId", e.target.value)
                        }
                        disabled={!isEditable}
                        title={
                          locationOptions.find(
                            (lo) => lo.id === row.workLocationId
                          )?.name || "Location"
                        }
                        className={cn(fieldCls, "text-xs px-1 py-1")}
                      >
                        {locationOptions.map((lo) => (
                          <option key={lo.id} value={lo.id}>
                            {lo.name}
                          </option>
                        ))}
                      </select>
                    </td>

                    {/* Shift */}
                    <td className="py-2 px-1.5">
                      <select
                        value={row.shiftId}
                        onChange={(e) =>
                          updateRowField(rIdx, "shiftId", e.target.value)
                        }
                        disabled={!isEditable}
                        title={
                          shiftOptions.find((so) => so.id === row.shiftId)
                            ?.name || "Shift"
                        }
                        className={cn(fieldCls, "text-xs px-1 py-1")}
                      >
                        {shiftOptions.map((so) => (
                          <option key={so.id} value={so.id}>
                            {so.name}
                          </option>
                        ))}
                      </select>
                    </td>

                    {/* Billing is determined by the task; submitted history retains its saved value. */}
                    <td className="py-2 px-1.5">
                      <span title="Billing type is set in the task catalog" className="block rounded-md bg-muted/40 px-2 py-1.5 text-xs text-muted-foreground">
                        {(isEditable ? projectActivities.find((activity) => activity.id === row.projectActivityId)?.billingType ?? "BILLABLE" : row.billingType) === "BILLABLE" ? "Billable" : "Non-billable"}
                      </span>
                    </td>

                    {/* 7 Daily Input Columns (Hours + Note inline) */}
                    {days.map((day, dIdx) => {
                      const col = getDayColumnMeta(day, weekendDays);
                      const hours = row.dayHours[dIdx] || 0;
                      const note = row.dayNotes[dIdx] || "";
                      const dayFull = formatDate(day.workDate, "full");

                      return (
                        <td
                          key={day.id}
                          className={cn(
                            "py-2.5 px-1.5 text-center border-l border-border/50 align-top",
                            col.cellBg
                          )}
                        >
                          <div className="flex flex-col gap-1">
                            {/* Hours Input */}
                            <input
                              type="number"
                              step="0.5"
                              min="0"
                              max={
                                allowOvertime
                                  ? Math.max(0, MAX_HOURS_PER_DAY - (day.leaveHours ?? 0))
                                  : Math.max(0, workingHoursPerDay - (day.leaveHours ?? 0))
                              }
                              disabled={!isEditable || col.isBlocked}
                              aria-invalid={Boolean(dayValidations[dIdx]?.type === "error" && hours > 0)}
                              value={hours === 0 ? "" : hours}
                              placeholder={col.isBlocked ? "—" : "0h"}
                              title={
                                col.isBeforeAppStart
                                  ? `${dayFull}: Prior to application start date`
                                  : col.isPreJoin
                                  ? `${dayFull}: Not Employed (Prior to joining date)`
                                  : col.isPostExit
                                  ? `${dayFull}: Employment ended (Post-exit)`
                                  : col.isRestDay
                                  ? `${dayFull}: Week Off (non-editable)`
                                  : col.isFullLeave
                                  ? `${dayFull}: On Leave (non-editable)`
                                  : day.isHoliday
                                  ? `${dayFull}: Holiday${day.holidayName ? ` — ${day.holidayName}` : ""}`
                                  : col.isWeekend
                                  ? `${dayFull}: Week Off (Weekend)`
                                  : dayValidations[dIdx]?.type === "error" && hours > 0
                                  ? dayValidations[dIdx]?.tooltip
                                  : `${dayFull}: ${hours}h logged`
                              }
                              onChange={(e) =>
                                updateDayHours(
                                  rIdx,
                                  dIdx,
                                  sanitizeHoursInput(e.target.value)
                                )
                              }
                              className={cn(
                                "w-full rounded-md border border-input bg-background py-1 text-center font-clock text-xs font-bold text-foreground transition focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground disabled:border-border/70",
                                dayValidations[dIdx]?.type === "error" && hours > 0
                                  ? "border-destructive bg-destructive/5 text-destructive focus:border-destructive focus:ring-destructive"
                                  : hours > 0
                                  ? "border-primary/40 bg-primary/5 text-primary"
                                  : col.isWeekend || day.isHoliday
                                  ? "bg-muted/50 border-border/70 text-muted-foreground"
                                  : ""
                              )}
                            />
                            {!col.isBlocked && dayValidations[dIdx]?.type === "error" && hours > 0 && (
                              <span
                                role="alert"
                                className="text-[0.58rem] font-semibold leading-tight text-destructive"
                              >
                                {dayValidations[dIdx]?.message}
                              </span>
                            )}

                            {/* Direct Note Input per Day with Tooltip */}
                            {!col.isBlocked && (
                              <input
                                type="text"
                                disabled={!isEditable}
                                value={note}
                                placeholder={col.isWeekend ? "Weekend note..." : day.isHoliday ? "Holiday note..." : "Note..."}
                                title={
                                  note
                                    ? `${dayFull} Note: "${note}"`
                                    : `Enter note for ${dayFull}`
                                }
                                onChange={(e) =>
                                  updateDayNote(rIdx, dIdx, e.target.value)
                                }
                                className={cn(
                                  "w-full rounded-md border border-input/60 bg-background px-1.5 py-0.5 text-[0.68rem] text-foreground transition placeholder:text-muted-foreground/40 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary disabled:cursor-not-allowed disabled:bg-muted/40",
                                  note ? "border-primary/30" : col.isWeekend || day.isHoliday ? "bg-muted/40 border-border/60" : ""
                                )}
                              />
                            )}
                            {col.isPreJoin && (
                              <span className="font-clock text-[0.55rem] text-muted-foreground italic py-0.5">
                                Pre-join
                              </span>
                            )}
                            {col.isPostExit && (
                              <span className="font-clock text-[0.55rem] text-muted-foreground italic py-0.5">
                                Post-exit
                              </span>
                            )}
                            {col.isBeforeAppStart && (
                              <span className="font-clock text-[0.55rem] text-muted-foreground italic py-0.5">
                                Pre-launch
                              </span>
                            )}
                            {col.isRestDay && (
                              <span className="font-clock text-[0.55rem] font-medium text-muted-foreground py-0.5">
                                Week Off
                              </span>
                            )}
                            {col.isFullLeave && (
                              <span className="font-clock text-[0.55rem] font-medium text-primary/80 py-0.5">
                                Leave
                              </span>
                            )}
                          </div>
                        </td>
                      );
                    })}

                    {/* Row Total */}
                    <td className="py-2.5 px-3 text-center border-l border-border/60 align-middle">
                      <span
                        className={cn(
                          "font-clock text-sm font-bold tabular-nums",
                          rowTotalHours > 0
                            ? "text-foreground"
                            : "text-muted-foreground/40"
                        )}
                      >
                        {rowTotalHours.toFixed(1)}h
                      </span>
                    </td>

                    {/* Actions */}
                    <td className="py-2.5 px-2 text-right align-middle">
                      <div className="flex items-center justify-end gap-1">
                        {isEditable && (
                          <>
                            <button
                              type="button"
                              onClick={() => copyRowMonToFri(rIdx)}
                              title="Copy Monday hours & note to all working days (Mon-Fri)"
                              className="inline-flex size-7 items-center justify-center rounded-lg text-muted-foreground hover:bg-primary/10 hover:text-primary transition"
                            >
                              <Copy className="size-3.5" />
                            </button>
                            {gridRows.length > 1 && (
                              <button
                                type="button"
                                onClick={() => removeGridRow(rIdx)}
                                title="Delete row"
                                className="inline-flex size-7 items-center justify-center rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition"
                              >
                                <Trash2 className="size-3.5" />
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}

              {gridRows.length === 0 && (
                <tr>
                  <td
                    colSpan={14}
                    className="py-12 text-center text-muted-foreground"
                  >
                    <p className="text-sm font-medium">
                      No project rows added yet.
                    </p>
                    {isEditable && (
                      <button
                        type="button"
                        onClick={addGridRow}
                        className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground shadow"
                      >
                        <Plus className="size-3.5" />
                        Add First Project
                      </button>
                    )}
                  </td>
                </tr>
              )}
            </tbody>

            {/* Daily Column Totals & Validation Strip */}
            <tfoot>
              <tr className="border-t-2 border-border bg-muted/30 font-clock font-bold">
                <td
                  colSpan={5}
                  className="py-3 px-4 text-xs font-display uppercase tracking-wider text-foreground"
                >
                  Daily Totals
                </td>

                {days.map((day, dIdx) => {
                  const logged = dayLoggedHours[dIdx];
                  const v = dayValidations[dIdx];
                  const col = getDayColumnMeta(day, weekendDays);

                  return (
                    <td
                      key={day.id}
                      className={cn(
                        "py-3 px-2 text-center border-l border-border/50",
                        col.footerBg
                      )}
                    >
                      <div
                        className="flex flex-col items-center cursor-help group/daytotal"
                        title={
                          v?.tooltip ||
                          (col.isRestDay
                            ? `${formatDate(day.workDate, "full")}: Week Off`
                            : day.isHoliday
                            ? `${formatDate(day.workDate, "full")}: ${day.holidayName || "Holiday"} (${logged.toFixed(1)}h)`
                            : col.isWeekend
                            ? `${formatDate(day.workDate, "full")}: Week Off (${logged.toFixed(1)}h logged)`
                            : `${formatDate(day.workDate, "full")}: ${logged.toFixed(1)}h logged of ${workingHoursPerDay}h standard capacity`)
                        }
                      >
                        <span
                          className={cn(
                            "text-xs tabular-nums font-bold transition",
                            v?.type === "error"
                              ? "text-destructive"
                              : logged >= workingHoursPerDay
                              ? "text-success"
                              : logged > 0
                              ? "text-primary"
                              : "text-muted-foreground/40"
                          )}
                        >
                          {logged.toFixed(1)}h
                        </span>
                        {v ? (
                          <span
                            className={cn(
                              "inline-flex items-center gap-0.5 text-[0.55rem] font-medium leading-tight mt-0.5 rounded px-1 py-0.2 border",
                              v.type === "error"
                                ? "border-destructive/30 bg-destructive/10 text-destructive font-bold"
                                : v.type === "overtime"
                                ? "border-primary/30 bg-primary/10 text-primary font-bold"
                                : v.type === "warning"
                                ? "border-warning/30 bg-warning/10 text-warning"
                                : "border-border bg-muted/40 text-muted-foreground"
                            )}
                          >
                            {v.type === "error" && <AlertTriangle className="size-2.5 shrink-0" />}
                            {v.type === "warning" && <Info className="size-2.5 shrink-0" />}
                            {v.message}
                          </span>
                        ) : col.isRestDay || (col.isWeekend && logged === 0) ? (
                          <span className="mt-0.5 rounded border border-border bg-secondary px-1 py-0.2 text-[0.55rem] font-medium leading-tight text-muted-foreground">
                            Week Off
                          </span>
                        ) : day.isHoliday ? (
                          <span className="mt-0.5 rounded border border-warning/30 bg-warning/10 px-1 py-0.2 text-[0.55rem] font-medium leading-tight text-warning">
                            Holiday
                          </span>
                        ) : null}
                      </div>
                    </td>
                  );
                })}

                <td className="py-3 px-3 text-center border-l border-border/60">
                  <span
                    className={cn(
                      "text-base tabular-nums font-bold",
                      totalLoggedHours >= expectedHours
                        ? "text-success"
                        : "text-primary"
                    )}
                  >
                    {totalLoggedHours.toFixed(1)}h
                  </span>
                </td>
                <td className="py-3 px-2"></td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>

      {/* ── Sticky Action Bar ───────────────────────────────────────────── */}
      {isEditable ? (
        <div className="sticky bottom-4 z-20">
          <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card/95 p-4 shadow-2xl backdrop-blur-xl sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2.5 text-xs text-muted-foreground">
              {autoSaveStatus === "SAVING" || savingIndicator ? (
                <span className="flex items-center gap-1.5 font-medium text-primary">
                  <Loader2 className="size-3.5 animate-spin" />
                  Auto-saving draft…
                </span>
              ) : autoSaveStatus === "SAVED" ? (
                <span className="flex items-center gap-1.5 font-medium text-success">
                  <CircleCheck className="size-3.5" />
                  Draft auto-saved {lastAutoSavedTime ? `at ${lastAutoSavedTime}` : ""}
                </span>
              ) : autoSaveStatus === "ERROR" ? (
                <span className="flex items-center gap-1.5 font-medium text-warning">
                  <AlertCircle className="size-3.5" />
                  Saved to browser cache (offline)
                </span>
              ) : (
                <span className="flex items-center gap-1.5 text-muted-foreground">
                  <Info className="size-4 shrink-0 text-primary" />
                  {isBench
                    ? "Log bench activity — training, certifications, internal assignments."
                    : "Fill weekly hours across your assigned project deliverables."}
                </span>
              )}
            </div>

            <div className="flex items-center gap-3">
              <span className="hidden font-clock text-xs tabular-nums text-muted-foreground sm:inline">
                <span className="font-semibold text-foreground">
                  {totalLoggedHours.toFixed(1)}
                </span>
                /{expectedHours}h
              </span>

              {isEditable && copyPreviousWeekEnabled && (
                <Dialog open={copyModalOpen} onOpenChange={setCopyModalOpen}>
                  <DialogTrigger asChild>
                    <button
                      type="button"
                      disabled={isPending}
                      className="inline-flex items-center gap-2 rounded-xl border border-border bg-muted/40 px-3.5 py-2 text-xs font-semibold text-foreground hover:bg-accent transition cursor-pointer"
                    >
                      <Copy className="size-3.5 text-primary" />
                      Copy Last Week
                    </button>
                  </DialogTrigger>
                  <DialogContent className="sm:max-w-md rounded-3xl border-border bg-card p-6 shadow-2xl">
                    <DialogHeader>
                      <div className="flex size-10 items-center justify-center rounded-2xl bg-primary/10 text-primary mb-2">
                        <Copy className="size-5" />
                      </div>
                      <DialogTitle className="font-display text-lg font-bold">
                        Copy Previous Week Timesheet
                      </DialogTitle>
                      <DialogDescription className="text-xs text-muted-foreground leading-relaxed">
                        Import your project assignments, activity codes, and tasks from the previous weekly timesheet into this period.
                      </DialogDescription>
                    </DialogHeader>

                    <div className="space-y-3 py-3">
                      <label className="text-[11px] font-semibold text-foreground block">
                        Select Import Mode:
                      </label>

                      {/* Option 1: Structure Only */}
                      <button
                        type="button"
                        onClick={() => setCopyMode("STRUCTURE_ONLY")}
                        className={cn(
                          "w-full text-left p-3.5 rounded-2xl border transition flex items-start gap-3 cursor-pointer",
                          copyMode === "STRUCTURE_ONLY"
                            ? "border-primary bg-primary/5 ring-1 ring-primary"
                            : "border-border bg-card hover:bg-muted/40"
                        )}
                      >
                        <div className={cn(
                          "flex size-5 shrink-0 items-center justify-center rounded-full border mt-0.5",
                          copyMode === "STRUCTURE_ONLY"
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-muted-foreground/40"
                        )}>
                          {copyMode === "STRUCTURE_ONLY" && <Check className="size-3" />}
                        </div>
                        <div className="space-y-0.5">
                          <span className="text-xs font-bold text-foreground block">
                            Copy Structure Only (Recommended)
                          </span>
                          <p className="text-[11px] text-muted-foreground leading-relaxed">
                            Imports project activity rows, shift, location, and billing codes with zero hours so you can log this week's hours fresh.
                          </p>
                        </div>
                      </button>

                      {/* Option 2: Structure and Hours */}
                      <button
                        type="button"
                        onClick={() => setCopyMode("STRUCTURE_AND_HOURS")}
                        className={cn(
                          "w-full text-left p-3.5 rounded-2xl border transition flex items-start gap-3 cursor-pointer",
                          copyMode === "STRUCTURE_AND_HOURS"
                            ? "border-primary bg-primary/5 ring-1 ring-primary"
                            : "border-border bg-card hover:bg-muted/40"
                        )}
                      >
                        <div className={cn(
                          "flex size-5 shrink-0 items-center justify-center rounded-full border mt-0.5",
                          copyMode === "STRUCTURE_AND_HOURS"
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-muted-foreground/40"
                        )}>
                          {copyMode === "STRUCTURE_AND_HOURS" && <Check className="size-3" />}
                        </div>
                        <div className="space-y-0.5">
                          <span className="text-xs font-bold text-foreground block">
                            Copy Structure, Hours &amp; Notes
                          </span>
                          <p className="text-[11px] text-muted-foreground leading-relaxed">
                            Copies rows and daily hour allocations (automatically skips days marked as holidays or leaves in the current week).
                          </p>
                        </div>
                      </button>
                    </div>

                    <div className="mt-2 flex items-center justify-end gap-2 pt-3 border-t border-border">
                      <button
                        type="button"
                        onClick={() => setCopyModalOpen(false)}
                        className="rounded-xl border border-border px-4 py-2 text-xs font-semibold text-muted-foreground hover:bg-muted hover:text-foreground transition cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCopyPreviousWeek(copyMode)}
                        disabled={isCopyPending}
                        className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground shadow hover:shadow-md transition cursor-pointer"
                      >
                        {isCopyPending ? (
                          <Loader2 className="size-3.5 animate-spin" />
                        ) : (
                          <Copy className="size-3.5" />
                        )}
                        Import Previous Week
                      </button>
                    </div>
                  </DialogContent>
                </Dialog>
              )}

              {isEditable && aiSuggestionsEnabled && (
                <button
                  type="button"
                  onClick={handleSuggest}
                  disabled={isPending}
                  className="inline-flex items-center gap-2 rounded-xl border border-primary/40 bg-primary/5 px-4 py-2 text-xs font-semibold text-primary hover:bg-primary/10 transition cursor-pointer"
                >
                  {isSuggesting ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="size-3.5" />
                  )}
                  Suggest with AI
                </button>
              )}

              <button
                type="button"
                onClick={handleSaveDraft}
                disabled={isPending}
                className="inline-flex items-center gap-2 rounded-xl border border-border px-4 py-2 text-xs font-semibold text-foreground hover:bg-accent transition"
              >
                <Save className="size-3.5" />
                Save Draft
              </button>

              <button
                type="button"
                onClick={handleSubmit}
                disabled={isPending || !canSubmit}
                title={
                  canSubmit
                    ? "Submit this completed weekly timesheet for managerial approval"
                    : hasValidationErrors
                    ? `Cannot submit: ${submissionBlockers.find((b) => b.type === "error")?.title || "Resolve action items"}`
                    : `Cannot submit: ${totalWorkHours.toFixed(1)}h logged of ${expectedHours}h required`
                }
                className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2 text-xs font-semibold text-primary-foreground shadow hover:shadow-md transition disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Send className="size-3.5" />
                Submit Week
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-2 rounded-3xl border border-border bg-card p-7 text-center">
          <span className="flex size-11 items-center justify-center rounded-xl bg-success/12 text-success">
            {header.status === "APPROVED" ? (
              <CheckCircle2 className="size-5" />
            ) : (
              <Lock className="size-5" />
            )}
          </span>
          <p className="text-sm text-muted-foreground">
            This timesheet is{" "}
            <span className="font-semibold text-foreground">
              {header.status.replace("_", " ").toLowerCase()}
            </span>{" "}
            and read-only.
          </p>
        </div>
      )}

      {/* ── All Past Timesheets Interactive List ───────────────────────── */}
      {historyList && historyList.length > 0 && (
        <section
          className="wp-rise rounded-3xl border border-border bg-card p-6 shadow-sm"
          style={{ animationDelay: "150ms" }}
        >
          {/* Header & Meta */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-5">
            <div>
              <h2 className="flex items-center gap-2 font-clock text-[0.62rem] font-medium uppercase tracking-[0.18em] text-muted-foreground">
                <History className="size-4 text-primary" />
                All Timesheets &amp; Past Weeks
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Navigate or inspect any previous timesheet period, submission status, and logged hours.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="font-clock text-xs text-muted-foreground bg-muted/50 border border-border/80 px-2.5 py-1 rounded-full">
                {filteredHistory.length} of {historyList.length} week{historyList.length > 1 ? "s" : ""}
              </span>
            </div>
          </div>

          {/* ── Filter Controls Bar ───────────────────────────────────────── */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 mb-4 rounded-2xl bg-muted/25 border border-border/60">
            {/* Search Box */}
            <div className="relative min-w-[200px] flex-1 max-w-xs">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
              <input
                type="text"
                value={historySearch}
                onChange={(e) => {
                  setHistorySearch(e.target.value);
                  setHistoryPage(1);
                }}
                placeholder="Search dates, months, status..."
                className="w-full rounded-xl border border-border bg-background py-1.5 pl-8 pr-3 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary/40 transition"
              />
              {historySearch && (
                <button
                  type="button"
                  onClick={() => {
                    setHistorySearch("");
                    setHistoryPage(1);
                  }}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[0.65rem] text-muted-foreground hover:text-foreground font-semibold px-1 rounded hover:bg-muted"
                >
                  ✕
                </button>
              )}
            </div>

            {/* Status Filter Badges */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-clock text-[0.62rem] font-bold uppercase tracking-wider text-muted-foreground mr-1 hidden sm:inline-block">
                Status:
              </span>
              {[
                { id: "ALL", label: "All" },
                { id: "DRAFT", label: "Draft" },
                { id: "SUBMITTED", label: "Submitted" },
                { id: "APPROVED", label: "Approved" },
                { id: "REJECTED", label: "Rejected" },
                { id: "RETURNED", label: "Returned" },
              ].map((pill) => {
                const isActive = historyStatusFilter === pill.id;
                return (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() => {
                      setHistoryStatusFilter(pill.id);
                      setHistoryPage(1);
                    }}
                    className={cn(
                      "rounded-lg px-2.5 py-1 text-xs font-medium transition",
                      isActive
                        ? "bg-primary text-primary-foreground font-semibold shadow-xs"
                        : "bg-background border border-border/80 text-muted-foreground hover:text-foreground hover:bg-accent/60"
                    )}
                  >
                    {pill.label}
                  </button>
                );
              })}
            </div>

            {/* Sort & Page Size Controls */}
            <div className="flex items-center gap-2">
              <select
                value={historySortOrder}
                onChange={(e) =>
                  setHistorySortOrder(e.target.value as "newest" | "oldest")
                }
                className="rounded-xl border border-border bg-background px-2.5 py-1.5 text-xs text-foreground focus:border-primary focus:outline-none"
              >
                <option value="newest">Newest First</option>
                <option value="oldest">Oldest First</option>
              </select>

              <select
                value={historyPageSize}
                onChange={(e) => {
                  setHistoryPageSize(Number(e.target.value));
                  setHistoryPage(1);
                }}
                className="rounded-xl border border-border bg-background px-2.5 py-1.5 text-xs text-foreground focus:border-primary focus:outline-none"
              >
                <option value={5}>5 / page</option>
                <option value={10}>10 / page</option>
                <option value={20}>20 / page</option>
              </select>
            </div>
          </div>

          {/* ── Timesheets List ───────────────────────────────────────────── */}
          {paginatedHistory.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-center rounded-2xl border border-dashed border-border/80 bg-muted/10">
              <History className="size-8 text-muted-foreground/50 mb-2" />
              <p className="text-sm font-semibold text-foreground">
                No timesheet weeks matched your filters.
              </p>
              <p className="text-xs text-muted-foreground mt-1 max-w-sm">
                Try clearing your search term or selecting a different status filter.
              </p>
              {(historySearch || historyStatusFilter !== "ALL") && (
                <button
                  type="button"
                  onClick={() => {
                    setHistorySearch("");
                    setHistoryStatusFilter("ALL");
                    setHistoryPage(1);
                  }}
                  className="mt-3 rounded-xl border border-border px-3 py-1 text-xs font-semibold text-foreground hover:bg-accent"
                >
                  Reset Filters
                </button>
              )}
            </div>
          ) : (
            <div className="divide-y divide-border overflow-hidden rounded-2xl border border-border/70">
              {paginatedHistory.map((timesheet) => {
                const isSelected = timesheet.weekStart === header.weekStart;
                const met = timesheet.submittedHours >= timesheet.expectedHours;

                return (
                  <div
                    key={timesheet.id}
                    onClick={() => {
                      if (!isSelected && !isPending) {
                        loadWeek(timesheet.weekStart);
                      }
                    }}
                    className={cn(
                      "flex flex-wrap items-center justify-between gap-4 p-4 transition cursor-pointer group",
                      isSelected
                        ? "bg-primary/10 border-l-4 border-l-primary"
                        : "hover:bg-accent/60"
                    )}
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className={cn(
                          "flex size-8 items-center justify-center rounded-lg border transition",
                          isSelected
                            ? "border-primary bg-primary text-primary-foreground font-bold shadow-xs"
                            : "border-border bg-muted/40 text-muted-foreground group-hover:border-primary/40 group-hover:text-primary"
                        )}
                      >
                        <CalendarDays className="size-4" />
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-foreground flex items-center gap-2">
                          {new Date(timesheet.weekStart).toLocaleDateString("en-US", {
                            month: "short",
                            day: "numeric",
                          })}
                          <span className="text-muted-foreground/60">—</span>
                          {new Date(timesheet.weekEnd).toLocaleDateString("en-US", {
                            month: "short",
                            day: "numeric",
                            year: "numeric",
                          })}
                          {isSelected && (
                            <span className="rounded-full bg-primary/20 px-2 py-0.5 text-[0.62rem] font-bold text-primary animate-in fade-in">
                              Active View
                            </span>
                          )}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {timesheet.submittedAt
                            ? `Submitted on ${new Date(timesheet.submittedAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}`
                            : "Draft period"}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-4">
                      <div className="flex flex-col items-end font-clock tabular-nums">
                        <span
                          className={cn(
                            "text-xs font-semibold",
                            met ? "text-success" : "text-primary"
                          )}
                        >
                          {timesheet.submittedHours.toFixed(1)} / {timesheet.expectedHours}h
                        </span>
                        {timesheet.coveredHours > 0 && (
                          <span className="text-[0.62rem] text-muted-foreground">
                            incl. {timesheet.coveredHours}h leave/holiday
                          </span>
                        )}
                      </div>

                      <span
                        className={cn(
                          "rounded-full px-2.5 py-0.5 font-clock text-[0.58rem] font-bold uppercase tracking-[0.12em]",
                          statusStyle(timesheet.status)
                        )}
                      >
                        {timesheet.status.replace("_", " ")}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* ── Pagination Controls Footer ─────────────────────────────────── */}
          {filteredHistory.length > historyPageSize && (
            <div className="mt-4 pt-4 border-t border-border/60 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-muted-foreground">
                Showing{" "}
                <span className="font-semibold text-foreground">
                  {(currentHistoryPage - 1) * historyPageSize + 1}
                </span>{" "}
                to{" "}
                <span className="font-semibold text-foreground">
                  {Math.min(currentHistoryPage * historyPageSize, filteredHistory.length)}
                </span>{" "}
                of{" "}
                <span className="font-semibold text-foreground">
                  {filteredHistory.length}
                </span>{" "}
                entries
              </p>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setHistoryPage(1)}
                  disabled={currentHistoryPage <= 1}
                  className="rounded-lg border border-border p-1.5 text-xs text-foreground hover:bg-accent disabled:opacity-40 disabled:cursor-not-allowed transition"
                  title="First Page"
                >
                  <ChevronsLeft className="size-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setHistoryPage((p) => Math.max(1, p - 1))}
                  disabled={currentHistoryPage <= 1}
                  className="rounded-lg border border-border p-1.5 text-xs text-foreground hover:bg-accent disabled:opacity-40 disabled:cursor-not-allowed transition"
                  title="Previous Page"
                >
                  <ChevronLeft className="size-3.5" />
                </button>

                {/* Page number indicators */}
                <div className="flex items-center gap-1 px-1">
                  {Array.from({ length: totalHistoryPages }, (_, idx) => idx + 1)
                    .filter((page) => {
                      return (
                        page === 1 ||
                        page === totalHistoryPages ||
                        Math.abs(page - currentHistoryPage) <= 1
                      );
                    })
                    .map((page, idx, arr) => {
                      const prev = arr[idx - 1];
                      const showEllipsis = prev && page - prev > 1;

                      return (
                        <div key={page} className="flex items-center gap-1">
                          {showEllipsis && (
                            <span className="text-xs text-muted-foreground px-1">
                              ...
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => setHistoryPage(page)}
                            className={cn(
                              "min-w-7 h-7 rounded-lg text-xs font-semibold transition",
                              currentHistoryPage === page
                                ? "bg-primary text-primary-foreground shadow-xs"
                                : "border border-border/80 bg-background text-muted-foreground hover:text-foreground hover:bg-accent/60"
                            )}
                          >
                            {page}
                          </button>
                        </div>
                      );
                    })}
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setHistoryPage((p) => Math.min(totalHistoryPages, p + 1))
                  }
                  disabled={currentHistoryPage >= totalHistoryPages}
                  className="rounded-lg border border-border p-1.5 text-xs text-foreground hover:bg-accent disabled:opacity-40 disabled:cursor-not-allowed transition"
                  title="Next Page"
                >
                  <ChevronRight className="size-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setHistoryPage(totalHistoryPages)}
                  disabled={currentHistoryPage >= totalHistoryPages}
                  className="rounded-lg border border-border p-1.5 text-xs text-foreground hover:bg-accent disabled:opacity-40 disabled:cursor-not-allowed transition"
                  title="Last Page"
                >
                  <ChevronsRight className="size-3.5" />
                </button>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
