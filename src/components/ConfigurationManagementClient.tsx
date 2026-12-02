"use client";

import React, { useState, useTransition, useMemo, useEffect, useCallback } from "react";
import Link from "next/link";
import { updateSystemSettings } from "../actions/admin";
import {
  Building2,
  Clock,
  Bell,
  Shield,
  Save,
  Check,
  Loader2,
  Info,
  RotateCcw,
  Sparkles,
  AlertCircle,
  Calendar,
  Globe,
  DollarSign,
  Mail,
  Zap,
  Sliders,
  CheckCircle2,
  HelpCircle,
  FileCode,
  ArrowRight,
  ShieldCheck,
  Lock,
} from "lucide-react";
import { SearchableSelect } from "./ui/searchable-select";
import { cn } from "@/lib/utils";

interface SystemSettingRecord {
  id?: string;
  key: string;
  value: string;
  description?: string | null;
  isActive?: boolean;
}

interface ConfigurationManagementClientProps {
  initialSettings: SystemSettingRecord[];
}

type TabType = "general" | "timesheets" | "approvals" | "notifications" | "maintenance";

const CURRENCY_OPTIONS = [
  { value: "USD", label: "USD ($) - US Dollar" },
  { value: "EUR", label: "EUR (€) - Euro" },
  { value: "GBP", label: "GBP (£) - British Pound" },
  { value: "INR", label: "INR (₹) - Indian Rupee" },
  { value: "CAD", label: "CAD ($) - Canadian Dollar" },
  { value: "AUD", label: "AUD ($) - Australian Dollar" },
  { value: "SGD", label: "SGD ($) - Singapore Dollar" },
  { value: "AED", label: "AED (د.إ) - UAE Dirham" },
];

const WEEK_DAY_OPTIONS = [
  { value: "MONDAY", label: "Monday (Standard ISO)" },
  { value: "SUNDAY", label: "Sunday (US & Middle East Standard)" },
  { value: "SATURDAY", label: "Saturday" },
  { value: "TUESDAY", label: "Tuesday" },
];

const CRON_PRESETS = [
  { label: "Every Friday at 9:00 AM", cron: "0 9 * * 5", desc: "Standard morning submission reminder" },
  { label: "Every Friday at 4:00 PM", cron: "0 16 * * 5", desc: "End of work week reminder" },
  { label: "Every Monday at 9:00 AM", cron: "0 9 * * 1", desc: "Start of week deadline warning" },
  { label: "Daily (Mon-Fri) at 5:00 PM", cron: "0 17 * * 1-5", desc: "Daily evening logging prompt" },
];

function parseCronHuman(cron: string): string {
  const trimmed = cron.trim();
  if (trimmed === "0 9 * * 5") return "Every Friday at 9:00 AM";
  if (trimmed === "0 16 * * 5") return "Every Friday at 4:00 PM";
  if (trimmed === "0 9 * * 1") return "Every Monday at 9:00 AM";
  if (trimmed === "0 17 * * 1-5") return "Monday through Friday at 5:00 PM";
  if (trimmed === "0 18 * * 5") return "Every Friday at 6:00 PM";
  if (trimmed.startsWith("0 ") && trimmed.endsWith(" * * 5")) {
    const hour = trimmed.split(" ")[1];
    return `Every Friday at ${hour}:00`;
  }
  return `Custom schedule: "${trimmed}"`;
}

export default function ConfigurationManagementClient({
  initialSettings,
}: ConfigurationManagementClientProps) {
  const [activeTab, setActiveTab] = useState<TabType>("general");
  const [isPending, startTransition] = useTransition();
  const [successMsg, setSuccessMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  // Map initial settings
  const initialMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const s of initialSettings) {
      map[s.key] = s.value;
    }
    return {
      ORGANIZATION_NAME: map["ORGANIZATION_NAME"] || "Workpilot Enterprise",
      DEFAULT_CURRENCY: map["DEFAULT_CURRENCY"] || "USD",
      WEEK_START_DAY: map["WEEK_START_DAY"] || "MONDAY",
      ORGANIZATION_DOMAIN: map["ORGANIZATION_DOMAIN"] || "systechusa.com",
      SUPPORT_EMAIL: map["SUPPORT_EMAIL"] || "support@workpilot.internal",

      // Timesheets
      TIMESHEET_START_DATE: map["TIMESHEET_START_DATE"] || "",
      DEFAULT_WORKING_HOURS_PER_DAY: map["DEFAULT_WORKING_HOURS_PER_DAY"] || "8",
      DEFAULT_WEEKLY_HOURS: map["DEFAULT_WEEKLY_HOURS"] || "40",
      ALLOW_OVERTIME_SUBMISSION: map["ALLOW_OVERTIME_SUBMISSION"] || "true",
      TIMESHEET_WEEKLY_DEADLINE: map["TIMESHEET_WEEKLY_DEADLINE"] || "Friday 18:00",
      LOCK_TIMESHEET_AFTER_DAYS: map["LOCK_TIMESHEET_AFTER_DAYS"] || "14",
      REQUIRE_TASK_DESCRIPTION: map["REQUIRE_TASK_DESCRIPTION"] || "false",

      // Approvals & Governance
      REQUIRE_DUAL_APPROVAL: map["REQUIRE_DUAL_APPROVAL"] || "true",
      AUTO_APPROVE_LEAVE_ENTRIES: map["AUTO_APPROVE_LEAVE_ENTRIES"] || "true",
      ALLOW_WEEKEND_LOGGING: map["ALLOW_WEEKEND_LOGGING"] || "true",
      BENCH_ACCESS_POLICY: map["BENCH_ACCESS_POLICY"] || "RESTRICTED",

      // Notifications
      ENABLE_EMAIL_NOTIFICATIONS: map["ENABLE_EMAIL_NOTIFICATIONS"] || "true",
      REMINDER_SCHEDULE_CRON: map["REMINDER_SCHEDULE_CRON"] || "0 9 * * 5",
      ESCALATION_REMINDER_DAYS: map["ESCALATION_REMINDER_DAYS"] || "2",
      ENABLE_MANAGER_DIGEST: map["ENABLE_MANAGER_DIGEST"] || "true",

      // System Maintenance & Feature Toggles
      AUDIT_LOG_RETENTION_DAYS: map["AUDIT_LOG_RETENTION_DAYS"] || "365",
      ENABLE_AI_TIMESHEET_SUGGESTIONS: map["ENABLE_AI_TIMESHEET_SUGGESTIONS"] || "true",
      ENABLE_TIMESHEET_COPY_PREVIOUS_WEEK: map["ENABLE_TIMESHEET_COPY_PREVIOUS_WEEK"] || "true",
      ENABLE_TIMESHEET_AUTOSAVE: map["ENABLE_TIMESHEET_AUTOSAVE"] || "true",
      TIMESHEET_AUTOSAVE_INTERVAL_SECONDS: map["TIMESHEET_AUTOSAVE_INTERVAL_SECONDS"] || "15",
    };
  }, [initialSettings]);

  const [formData, setFormData] = useState(initialMap);

  // Detect dirty state
  const isDirty = useMemo(() => {
    return Object.keys(formData).some(
      (key) => formData[key as keyof typeof formData] !== initialMap[key as keyof typeof initialMap]
    );
  }, [formData, initialMap]);

  const handleChange = (field: string, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleReset = () => {
    if (confirm("Reset all fields back to their saved state?")) {
      setFormData(initialMap);
      setErrorMsg("");
      setSuccessMsg("");
    }
  };

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setSuccessMsg("");
    setErrorMsg("");

    const payload = Object.keys(formData).map((key) => ({
      key,
      value: formData[key as keyof typeof formData],
    }));

    startTransition(async () => {
      const res = await updateSystemSettings(payload);
      if (res.success) {
        setSuccessMsg("System configuration saved and applied across all modules.");
        setTimeout(() => setSuccessMsg(""), 4000);
      } else {
        setErrorMsg(res.error || "Failed to update configuration.");
      }
    });
  };

  // Keyboard shortcut Ctrl+S / Cmd+S
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "s") {
        e.preventDefault();
        if (isDirty && !isPending) {
          handleSubmit();
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isDirty, isPending, formData]);

  const tabs: { id: TabType; label: string; icon: React.ElementType; count?: number }[] = [
    { id: "general", label: "General & Org", icon: Building2 },
    { id: "timesheets", label: "Timesheets & Hours", icon: Clock },
    { id: "approvals", label: "Approvals & Access", icon: ShieldCheck },
    { id: "notifications", label: "Notifications & Cron", icon: Bell },
    { id: "maintenance", label: "Policies & Audit", icon: Sliders },
  ];

  return (
    <div className="space-y-6">
      {/* Top Header Card / Navigation */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        {/* Tab Switcher Pills */}
        <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-border bg-card p-1.5 shadow-2xs">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  "flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all cursor-pointer",
                  isActive
                    ? "bg-primary text-primary-foreground shadow-xs"
                    : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                )}
              >
                <Icon className={cn("size-3.5", isActive ? "text-primary-foreground" : "text-muted-foreground")} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Global Quick Info */}
        <div className="flex items-center gap-3">
          {isDirty && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-[11px] font-semibold text-amber-600 dark:text-amber-400 animate-pulse">
              <AlertCircle className="size-3" />
              Unsaved changes
            </span>
          )}
          <button
            type="button"
            onClick={handleReset}
            disabled={!isDirty || isPending}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3 py-2 text-xs font-semibold text-muted-foreground transition hover:bg-muted hover:text-foreground disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
          >
            <RotateCcw className="size-3.5" />
            Reset
          </button>
          <button
            type="button"
            onClick={() => handleSubmit()}
            disabled={isPending || !isDirty}
            className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-foreground shadow-sm transition hover:bg-primary/90 disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
          >
            {isPending ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <Save className="size-3.5" />
            )}
            Save Changes
          </button>
        </div>
      </div>

      {/* Message Notifications */}
      {successMsg && (
        <div className="flex items-center gap-2.5 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-xs font-semibold text-emerald-700 dark:text-emerald-300 animate-in fade-in duration-200">
          <CheckCircle2 className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
          <span>{successMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="flex items-center gap-2.5 rounded-2xl border border-destructive/30 bg-destructive/10 p-4 text-xs font-semibold text-destructive animate-in fade-in duration-200">
          <AlertCircle className="size-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Main Settings Form */}
      <form onSubmit={handleSubmit} className="space-y-6">
        {/* =========================================================================
            TAB 1: GENERAL PROFILE & LOCALIZATION
        ========================================================================= */}
        {activeTab === "general" && (
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="space-y-6 lg:col-span-2">
              {/* Organization Identification */}
              <div className="rounded-2xl border border-border bg-card p-6 shadow-2xs space-y-5">
                <div className="flex items-center gap-2.5 pb-2 border-b border-border/80">
                  <div className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <Building2 className="size-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-foreground">
                      Organization Profile
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      Core enterprise naming and corporate tenant domain identifiers.
                    </p>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-foreground">
                      Organization Display Name <span className="text-destructive">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={formData.ORGANIZATION_NAME}
                      onChange={(e) => handleChange("ORGANIZATION_NAME", e.target.value)}
                      placeholder="e.g. Workpilot Global Technologies"
                      className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 shadow-2xs"
                    />
                    <p className="text-[11px] text-muted-foreground">
                      Appears across top navigation bar, export headers, and official notification emails.
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-foreground">
                      Corporate Tenant Domain
                    </label>
                    <input
                      type="text"
                      value={formData.ORGANIZATION_DOMAIN}
                      onChange={(e) => handleChange("ORGANIZATION_DOMAIN", e.target.value)}
                      placeholder="e.g. systechusa.com"
                      className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 shadow-2xs font-mono"
                    />
                    <p className="text-[11px] text-muted-foreground">
                      Domain used for Microsoft Entra ID single sign-on authentication.
                    </p>
                  </div>

                  <div className="space-y-1.5 sm:col-span-2">
                    <label className="text-xs font-semibold text-foreground">
                      Admin & Support Dispatch Email
                    </label>
                    <input
                      type="email"
                      value={formData.SUPPORT_EMAIL}
                      onChange={(e) => handleChange("SUPPORT_EMAIL", e.target.value)}
                      placeholder="e.g. timesheet-help@company.com"
                      className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 shadow-2xs"
                    />
                    <p className="text-[11px] text-muted-foreground">
                      Recipient for platform error alerts and support escalation inquiries.
                    </p>
                  </div>
                </div>
              </div>

              {/* Regional & Financial Defaults */}
              <div className="rounded-2xl border border-border bg-card p-6 shadow-2xs space-y-5">
                <div className="flex items-center gap-2.5 pb-2 border-b border-border/80">
                  <div className="flex size-8 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                    <DollarSign className="size-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-foreground">
                      Currency & Global Calendar
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      Base currency fallback for reporting and enterprise work week calendar start.
                    </p>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-foreground">
                      Default Reporting Currency <span className="text-destructive">*</span>
                    </label>
                    <SearchableSelect
                      value={formData.DEFAULT_CURRENCY}
                      onChange={(val) => handleChange("DEFAULT_CURRENCY", val)}
                      placeholder="Select base currency"
                      searchPlaceholder="Search currency..."
                      options={CURRENCY_OPTIONS}
                    />
                    <p className="text-[11px] text-muted-foreground">
                      Used for project budgeting totals and financial allocation metrics.
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-foreground">
                      Week Starts On <span className="text-destructive">*</span>
                    </label>
                    <SearchableSelect
                      value={formData.WEEK_START_DAY}
                      onChange={(val) => handleChange("WEEK_START_DAY", val)}
                      placeholder="Select week start day"
                      searchPlaceholder="Search day..."
                      options={WEEK_DAY_OPTIONS}
                    />
                    <p className="text-[11px] text-muted-foreground">
                      Dictates the 7-day period for timesheet grid calculations.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Sidebar Context / Summary */}
            <div className="space-y-4">
              <div className="rounded-2xl border border-border bg-muted/20 p-5 space-y-3">
                <div className="flex items-center gap-2 text-primary font-bold text-xs uppercase tracking-wider">
                  <Globe className="size-4" />
                  <span>Country Policy Hierarchy</span>
                </div>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Global settings provide defaults. When an employee is assigned to a specific country (e.g. India or United States), the localized <strong>Country Policy</strong> takes precedence for public holidays and weekly work hours.
                </p>
                <div className="pt-2">
                  <Link
                    href="/dashboard/admin/countries"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
                  >
                    <span>Manage Country Policies</span>
                    <ArrowRight className="size-3" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* =========================================================================
            TAB 2: TIMESHEETS & WORKING RULES
        ========================================================================= */}
        {activeTab === "timesheets" && (
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="space-y-6 lg:col-span-2">
              {/* Application Start Date / Go-Live Cutover */}
              <div className="rounded-2xl border border-border bg-card p-6 shadow-2xs space-y-5">
                <div className="flex items-center gap-2.5 pb-2 border-b border-border/80">
                  <div className="flex size-8 items-center justify-center rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
                    <Calendar className="size-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-foreground">
                      Application Cutover &amp; Timesheet Start Date
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      Defines the official start date of this platform. Employees can only clock timesheets from this date onwards, and overdue alerts will only calculate from this point.
                    </p>
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-foreground">
                      Timesheet Go-Live Start Date
                    </label>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <input
                        type="date"
                        value={formData.TIMESHEET_START_DATE}
                        onChange={(e) => handleChange("TIMESHEET_START_DATE", e.target.value)}
                        className="w-48 rounded-xl border border-border bg-background px-3.5 py-2 text-xs font-semibold text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 shadow-2xs"
                      />
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            const now = new Date();
                            const y = now.getFullYear();
                            const m = String(now.getMonth() + 1).padStart(2, "0");
                            const d = String(now.getDate()).padStart(2, "0");
                            handleChange("TIMESHEET_START_DATE", `${y}-${m}-${d}`);
                          }}
                          className="rounded-lg border border-border bg-background px-2.5 py-1 text-[11px] font-semibold text-muted-foreground hover:bg-muted hover:text-foreground transition cursor-pointer"
                        >
                          Today
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const now = new Date();
                            const y = now.getFullYear();
                            const m = String(now.getMonth() + 1).padStart(2, "0");
                            handleChange("TIMESHEET_START_DATE", `${y}-${m}-01`);
                          }}
                          className="rounded-lg border border-border bg-background px-2.5 py-1 text-[11px] font-semibold text-muted-foreground hover:bg-muted hover:text-foreground transition cursor-pointer"
                        >
                          1st of Month
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const now = new Date();
                            const day = now.getDay();
                            const diff = day === 0 ? -6 : 1 - day;
                            const monday = new Date(now);
                            monday.setDate(now.getDate() + diff);
                            const y = monday.getFullYear();
                            const m = String(monday.getMonth() + 1).padStart(2, "0");
                            const d = String(monday.getDate()).padStart(2, "0");
                            handleChange("TIMESHEET_START_DATE", `${y}-${m}-${d}`);
                          }}
                          className="rounded-lg border border-border bg-background px-2.5 py-1 text-[11px] font-semibold text-muted-foreground hover:bg-muted hover:text-foreground transition cursor-pointer"
                        >
                          Current Week Monday
                        </button>
                        {formData.TIMESHEET_START_DATE && (
                          <button
                            type="button"
                            onClick={() => handleChange("TIMESHEET_START_DATE", "")}
                            className="rounded-lg border border-destructive/20 bg-destructive/5 px-2.5 py-1 text-[11px] font-semibold text-destructive hover:bg-destructive/10 transition cursor-pointer"
                          >
                            Clear
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  <p className="text-[11px] text-muted-foreground leading-relaxed">
                    {formData.TIMESHEET_START_DATE ? (
                      <span className="text-primary font-medium">
                        Active Policy: Timesheets prior to {new Date(formData.TIMESHEET_START_DATE).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })} cannot be clocked or submitted, and past periods before this date are excluded from overdue notifications and delinquency reports.
                      </span>
                    ) : (
                      <span>
                        No start date set. Employees can log timesheets for any past period permitted by the policy, and overdue tracking checks all standard lookback periods.
                      </span>
                    )}
                  </p>
                </div>
              </div>

              {/* Daily & Weekly Hours Rules */}
              <div className="rounded-2xl border border-border bg-card p-6 shadow-2xs space-y-5">
                <div className="flex items-center gap-2.5 pb-2 border-b border-border/80">
                  <div className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <Clock className="size-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-foreground">
                      Standard Expected Working Hours
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      Daily and weekly hour targets used for timesheet progress bars and variance alerts.
                    </p>
                  </div>
                </div>

                <div className="grid gap-5 sm:grid-cols-2">
                  {/* Daily Hours */}
                  <div className="space-y-2">
                    <label className="text-xs font-semibold text-foreground">
                      Default Hours / Working Day <span className="text-destructive">*</span>
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        step="0.5"
                        min="1"
                        max="24"
                        required
                        value={formData.DEFAULT_WORKING_HOURS_PER_DAY}
                        onChange={(e) => handleChange("DEFAULT_WORKING_HOURS_PER_DAY", e.target.value)}
                        className="w-24 rounded-xl border border-border bg-background px-3 py-2 text-center text-xs font-bold text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 shadow-2xs"
                      />
                      <div className="flex items-center gap-1">
                        {[7.5, 8.0, 8.5, 9.0].map((h) => (
                          <button
                            key={h}
                            type="button"
                            onClick={() => handleChange("DEFAULT_WORKING_HOURS_PER_DAY", String(h))}
                            className={cn(
                              "rounded-lg border px-2 py-1 text-[11px] font-semibold transition cursor-pointer",
                              formData.DEFAULT_WORKING_HOURS_PER_DAY === String(h)
                                ? "border-primary bg-primary/10 text-primary"
                                : "border-border bg-background text-muted-foreground hover:bg-muted"
                            )}
                          >
                            {h}h
                          </button>
                        ))}
                      </div>
                    </div>
                    <p className="text-[11px] text-muted-foreground">
                      Target hours expected per working day for full-time staff.
                    </p>
                  </div>

                  {/* Weekly Hours */}
                  <div className="space-y-2">
                    <label className="text-xs font-semibold text-foreground">
                      Weekly Expected Target Hours <span className="text-destructive">*</span>
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        step="1"
                        min="1"
                        max="168"
                        required
                        value={formData.DEFAULT_WEEKLY_HOURS}
                        onChange={(e) => handleChange("DEFAULT_WEEKLY_HOURS", e.target.value)}
                        className="w-24 rounded-xl border border-border bg-background px-3 py-2 text-center text-xs font-bold text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 shadow-2xs"
                      />
                      <div className="flex items-center gap-1">
                        {[37.5, 40, 45].map((w) => (
                          <button
                            key={w}
                            type="button"
                            onClick={() => handleChange("DEFAULT_WEEKLY_HOURS", String(w))}
                            className={cn(
                              "rounded-lg border px-2 py-1 text-[11px] font-semibold transition cursor-pointer",
                              formData.DEFAULT_WEEKLY_HOURS === String(w)
                                ? "border-primary bg-primary/10 text-primary"
                                : "border-border bg-background text-muted-foreground hover:bg-muted"
                            )}
                          >
                            {w}h
                          </button>
                        ))}
                      </div>
                    </div>
                    <p className="text-[11px] text-muted-foreground">
                      Standard threshold required before submission can be submitted.
                    </p>
                  </div>

                  {/* Weekly Submission Deadline */}
                  <div className="space-y-1.5 sm:col-span-2">
                    <label className="text-xs font-semibold text-foreground">
                      Timesheet Weekly Submission Deadline <span className="text-destructive">*</span>
                    </label>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        required
                        value={formData.TIMESHEET_WEEKLY_DEADLINE}
                        onChange={(e) => handleChange("TIMESHEET_WEEKLY_DEADLINE", e.target.value)}
                        placeholder="e.g. Friday 18:00 or Monday 10:00"
                        className="flex-1 min-w-[200px] rounded-xl border border-border bg-background px-3.5 py-2 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 shadow-2xs"
                      />
                      <div className="flex items-center gap-1">
                        {["Friday 18:00", "Friday 20:00", "Monday 09:00"].map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => handleChange("TIMESHEET_WEEKLY_DEADLINE", preset)}
                            className={cn(
                              "rounded-lg border px-2 py-1.5 text-[11px] font-semibold transition cursor-pointer",
                              formData.TIMESHEET_WEEKLY_DEADLINE === preset
                                ? "border-primary bg-primary/10 text-primary"
                                : "border-border bg-background text-muted-foreground hover:bg-muted"
                            )}
                          >
                            {preset}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Submission Policy Toggles */}
              <div className="rounded-2xl border border-border bg-card p-6 shadow-2xs space-y-5">
                <div className="flex items-center gap-2.5 pb-2 border-b border-border/80">
                  <div className="flex size-8 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400">
                    <Shield className="size-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-foreground">
                      Submission Restrictions & Locks
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      Control overtime logging, weekend tracking, and retro-active edits.
                    </p>
                  </div>
                </div>

                <div className="divide-y divide-border/60">
                  {/* Allow Overtime */}
                  <div className="flex items-center justify-between py-3.5">
                    <div className="space-y-0.5 pr-4">
                      <span className="text-xs font-bold text-foreground">Allow Overtime Hours</span>
                      <p className="text-[11px] text-muted-foreground">
                        Permits employees to submit weekly timesheets exceeding standard target hours.
                      </p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={formData.ALLOW_OVERTIME_SUBMISSION === "true"}
                      onClick={() =>
                        handleChange(
                          "ALLOW_OVERTIME_SUBMISSION",
                          formData.ALLOW_OVERTIME_SUBMISSION === "true" ? "false" : "true"
                        )
                      }
                      className={cn(
                        "relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-primary/40",
                        formData.ALLOW_OVERTIME_SUBMISSION === "true" ? "bg-primary" : "bg-muted"
                      )}
                    >
                      <span
                        className={cn(
                          "pointer-events-none inline-block size-5 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out",
                          formData.ALLOW_OVERTIME_SUBMISSION === "true" ? "translate-x-5" : "translate-x-0"
                        )}
                      />
                    </button>
                  </div>

                  {/* Allow Weekend Logging */}
                  <div className="flex items-center justify-between py-3.5">
                    <div className="space-y-0.5 pr-4">
                      <span className="text-xs font-bold text-foreground">Enable Weekend Tracking</span>
                      <p className="text-[11px] text-muted-foreground">
                        Displays Saturday and Sunday as active editable column entries in the weekly grid.
                      </p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={formData.ALLOW_WEEKEND_LOGGING === "true"}
                      onClick={() =>
                        handleChange(
                          "ALLOW_WEEKEND_LOGGING",
                          formData.ALLOW_WEEKEND_LOGGING === "true" ? "false" : "true"
                        )
                      }
                      className={cn(
                        "relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-primary/40",
                        formData.ALLOW_WEEKEND_LOGGING === "true" ? "bg-primary" : "bg-muted"
                      )}
                    >
                      <span
                        className={cn(
                          "pointer-events-none inline-block size-5 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out",
                          formData.ALLOW_WEEKEND_LOGGING === "true" ? "translate-x-5" : "translate-x-0"
                        )}
                      />
                    </button>
                  </div>

                  {/* Lock Past Periods */}
                  <div className="flex items-center justify-between py-3.5">
                    <div className="space-y-0.5 pr-4">
                      <span className="text-xs font-bold text-foreground">Auto-Lock Historical Periods</span>
                      <p className="text-[11px] text-muted-foreground">
                        Automatically lock past weeks from employee modifications after {formData.LOCK_TIMESHEET_AFTER_DAYS} days.
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min="1"
                        max="90"
                        value={formData.LOCK_TIMESHEET_AFTER_DAYS}
                        onChange={(e) => handleChange("LOCK_TIMESHEET_AFTER_DAYS", e.target.value)}
                        className="w-16 rounded-xl border border-border bg-background px-2 py-1 text-center text-xs font-bold text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
                      />
                      <span className="text-xs text-muted-foreground">days</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Sidebar Context */}
            <div className="space-y-4">
              <div className="rounded-2xl border border-border bg-card p-5 space-y-3 shadow-2xs">
                <div className="flex items-center gap-2 text-primary font-bold text-xs uppercase tracking-wider">
                  <Sparkles className="size-4" />
                  <span>AI Suggestions</span>
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  AI Timesheet Auto-Fill analyzes assigned client projects and previous habits to generate daily timesheet recommendations.
                </p>
                <div className="flex items-center justify-between pt-2 border-t border-border">
                  <span className="text-xs font-semibold text-foreground">Enable AI Assistance</span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={formData.ENABLE_AI_TIMESHEET_SUGGESTIONS === "true"}
                    onClick={() =>
                      handleChange(
                        "ENABLE_AI_TIMESHEET_SUGGESTIONS",
                        formData.ENABLE_AI_TIMESHEET_SUGGESTIONS === "true" ? "false" : "true"
                      )
                    }
                    className={cn(
                      "relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out",
                      formData.ENABLE_AI_TIMESHEET_SUGGESTIONS === "true" ? "bg-primary" : "bg-muted"
                    )}
                  >
                    <span
                      className={cn(
                        "pointer-events-none inline-block size-4 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out",
                        formData.ENABLE_AI_TIMESHEET_SUGGESTIONS === "true" ? "translate-x-4" : "translate-x-0"
                      )}
                    />
                  </button>
                </div>
              </div>

              {/* Copy Previous Week Feature Card */}
              <div className="rounded-2xl border border-border bg-card p-5 space-y-3 shadow-2xs">
                <div className="flex items-center gap-2 text-primary font-bold text-xs uppercase tracking-wider">
                  <RotateCcw className="size-4" />
                  <span>Timesheet Copying</span>
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Allow employees to copy project allocations, tasks, or hours from their previous weekly timesheet with 1-click.
                </p>
                <div className="flex items-center justify-between pt-2 border-t border-border">
                  <span className="text-xs font-semibold text-foreground">Enable Copy Last Week</span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={formData.ENABLE_TIMESHEET_COPY_PREVIOUS_WEEK === "true"}
                    onClick={() =>
                      handleChange(
                        "ENABLE_TIMESHEET_COPY_PREVIOUS_WEEK",
                        formData.ENABLE_TIMESHEET_COPY_PREVIOUS_WEEK === "true" ? "false" : "true"
                      )
                    }
                    className={cn(
                      "relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out",
                      formData.ENABLE_TIMESHEET_COPY_PREVIOUS_WEEK === "true" ? "bg-primary" : "bg-muted"
                    )}
                  >
                    <span
                      className={cn(
                        "pointer-events-none inline-block size-4 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out",
                        formData.ENABLE_TIMESHEET_COPY_PREVIOUS_WEEK === "true" ? "translate-x-4" : "translate-x-0"
                      )}
                    />
                  </button>
                </div>
              </div>

              {/* Auto-Save & Background Sync Feature Card */}
              <div className="rounded-2xl border border-border bg-card p-5 space-y-3 shadow-2xs">
                <div className="flex items-center gap-2 text-primary font-bold text-xs uppercase tracking-wider">
                  <Save className="size-4" />
                  <span>Smart Auto-Save</span>
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Automatically save changes to the database in the background while employees are editing timesheets.
                </p>
                <div className="flex items-center justify-between pt-2 border-t border-border">
                  <span className="text-xs font-semibold text-foreground">Enable Auto-Save</span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={formData.ENABLE_TIMESHEET_AUTOSAVE === "true"}
                    onClick={() =>
                      handleChange(
                        "ENABLE_TIMESHEET_AUTOSAVE",
                        formData.ENABLE_TIMESHEET_AUTOSAVE === "true" ? "false" : "true"
                      )
                    }
                    className={cn(
                      "relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out",
                      formData.ENABLE_TIMESHEET_AUTOSAVE === "true" ? "bg-primary" : "bg-muted"
                    )}
                  >
                    <span
                      className={cn(
                        "pointer-events-none inline-block size-4 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out",
                        formData.ENABLE_TIMESHEET_AUTOSAVE === "true" ? "translate-x-4" : "translate-x-0"
                      )}
                    />
                  </button>
                </div>

                {formData.ENABLE_TIMESHEET_AUTOSAVE === "true" && (
                  <div className="pt-2 border-t border-border/60 space-y-1.5">
                    <label className="text-[11px] font-semibold text-foreground flex items-center justify-between">
                      <span>Auto-Save Delay</span>
                      <span className="font-clock text-primary font-bold">
                        {formData.TIMESHEET_AUTOSAVE_INTERVAL_SECONDS || "15"}s
                      </span>
                    </label>
                    <div className="flex flex-wrap items-center gap-1">
                      {["5", "10", "15", "30", "60"].map((sec) => (
                        <button
                          key={sec}
                          type="button"
                          onClick={() => handleChange("TIMESHEET_AUTOSAVE_INTERVAL_SECONDS", sec)}
                          className={cn(
                            "rounded-lg border px-2 py-0.5 text-[11px] font-semibold transition cursor-pointer",
                            (formData.TIMESHEET_AUTOSAVE_INTERVAL_SECONDS || "15") === sec
                              ? "border-primary bg-primary/10 text-primary"
                              : "border-border bg-background text-muted-foreground hover:bg-muted"
                          )}
                        >
                          {sec}s
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* =========================================================================
            TAB 3: APPROVALS & GOVERNANCE
        ========================================================================= */}
        {activeTab === "approvals" && (
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="space-y-6 lg:col-span-2">
              <div className="rounded-2xl border border-border bg-card p-6 shadow-2xs space-y-5">
                <div className="flex items-center gap-2.5 pb-2 border-b border-border/80">
                  <div className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <ShieldCheck className="size-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-foreground">
                      Approval Routing & Governance
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      Configure multi-tier approval gates between Approvers and TMG/Finance.
                    </p>
                  </div>
                </div>

                <div className="divide-y divide-border/60">
                  {/* Two-Tier Approvals */}
                  <div className="flex items-center justify-between py-3.5">
                    <div className="space-y-0.5 pr-4">
                      <span className="text-xs font-bold text-foreground">Two-Tier Approval Chain</span>
                      <p className="text-[11px] text-muted-foreground">
                        Requires Timesheet approval first from the Project Approver, followed by final sign-off from TMG / Finance.
                      </p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={formData.REQUIRE_DUAL_APPROVAL === "true"}
                      onClick={() =>
                        handleChange(
                          "REQUIRE_DUAL_APPROVAL",
                          formData.REQUIRE_DUAL_APPROVAL === "true" ? "false" : "true"
                        )
                      }
                      className={cn(
                        "relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-primary/40",
                        formData.REQUIRE_DUAL_APPROVAL === "true" ? "bg-primary" : "bg-muted"
                      )}
                    >
                      <span
                        className={cn(
                          "pointer-events-none inline-block size-5 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out",
                          formData.REQUIRE_DUAL_APPROVAL === "true" ? "translate-x-5" : "translate-x-0"
                        )}
                      />
                    </button>
                  </div>

                  {/* Bench Pool Access Policy */}
                  <div className="py-4 space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="space-y-0.5">
                        <span className="text-xs font-bold text-foreground">Bench Project Policy</span>
                        <p className="text-[11px] text-muted-foreground">
                          Control how unallocated employees interact with the internal Bench pool.
                        </p>
                      </div>
                      <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-[10px] font-bold text-primary">
                        Explicit Project Only
                      </span>
                    </div>
                    <div className="rounded-xl border border-border/80 bg-muted/20 p-3 text-xs text-muted-foreground">
                      Bench is treated as a dedicated project (<code className="font-mono text-foreground font-bold">BENCH</code>). Only staff explicitly assigned by Finance or an Approver can log time to Bench.
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Governance Notes */}
            <div className="space-y-4">
              <div className="rounded-2xl border border-border bg-card p-5 space-y-3 shadow-2xs">
                <div className="flex items-center gap-2 text-primary font-bold text-xs uppercase tracking-wider">
                  <Lock className="size-4" />
                  <span>Audit Trail</span>
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  All approval actions (Approve, Reject, Revoke, Delegate) are cryptographically timestamped and logged with user identity in the audit trail.
                </p>
                <div className="pt-2">
                  <Link
                    href="/dashboard/admin/audit-logs"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
                  >
                    <span>Inspect Audit Logs</span>
                    <ArrowRight className="size-3" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* =========================================================================
            TAB 4: NOTIFICATIONS & CRON DISPATCHES
        ========================================================================= */}
        {activeTab === "notifications" && (
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="space-y-6 lg:col-span-2">
              <div className="rounded-2xl border border-border bg-card p-6 shadow-2xs space-y-5">
                <div className="flex items-center gap-2.5 pb-2 border-b border-border/80">
                  <div className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <Mail className="size-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-foreground">
                      Automated Email Dispatch Engine
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      Configure background reminder notifications, submission nudges, and manager digests.
                    </p>
                  </div>
                </div>

                <div className="divide-y divide-border/60">
                  {/* Master Switch */}
                  <div className="flex items-center justify-between py-3.5">
                    <div className="space-y-0.5 pr-4">
                      <span className="text-xs font-bold text-foreground">Master Email Notifications Switch</span>
                      <p className="text-[11px] text-muted-foreground">
                        Controls whether system notifications are dispatched to employees and approvers.
                      </p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={formData.ENABLE_EMAIL_NOTIFICATIONS === "true"}
                      onClick={() =>
                        handleChange(
                          "ENABLE_EMAIL_NOTIFICATIONS",
                          formData.ENABLE_EMAIL_NOTIFICATIONS === "true" ? "false" : "true"
                        )
                      }
                      className={cn(
                        "relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-primary/40",
                        formData.ENABLE_EMAIL_NOTIFICATIONS === "true" ? "bg-primary" : "bg-muted"
                      )}
                    >
                      <span
                        className={cn(
                          "pointer-events-none inline-block size-5 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out",
                          formData.ENABLE_EMAIL_NOTIFICATIONS === "true" ? "translate-x-5" : "translate-x-0"
                        )}
                      />
                    </button>
                  </div>

                  {/* Cron Schedule */}
                  <div className="py-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-bold text-foreground">
                        Timesheet Reminder Cron Schedule
                      </label>
                      <span className="font-mono text-xs font-bold text-primary bg-primary/10 px-2.5 py-0.5 rounded-md">
                        {formData.REMINDER_SCHEDULE_CRON}
                      </span>
                    </div>

                    <div className="grid gap-2 sm:grid-cols-2">
                      {CRON_PRESETS.map((preset) => (
                        <button
                          key={preset.cron}
                          type="button"
                          onClick={() => handleChange("REMINDER_SCHEDULE_CRON", preset.cron)}
                          className={cn(
                            "flex flex-col items-start rounded-xl border p-3 text-left transition cursor-pointer",
                            formData.REMINDER_SCHEDULE_CRON === preset.cron
                              ? "border-primary bg-primary/5 text-foreground ring-1 ring-primary"
                              : "border-border bg-background text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                          )}
                        >
                          <div className="flex items-center justify-between w-full">
                            <span className="text-xs font-bold text-foreground">{preset.label}</span>
                            {formData.REMINDER_SCHEDULE_CRON === preset.cron && (
                              <Check className="size-3.5 text-primary" />
                            )}
                          </div>
                          <span className="mt-1 text-[11px] text-muted-foreground">{preset.desc}</span>
                          <span className="mt-2 font-mono text-[10px] text-primary/80">{preset.cron}</span>
                        </button>
                      ))}
                    </div>

                    {/* Custom Cron Input */}
                    <div className="pt-2 space-y-1.5">
                      <label className="text-[11px] font-semibold text-muted-foreground">
                        Or enter custom 5-field Cron Expression
                      </label>
                      <input
                        type="text"
                        value={formData.REMINDER_SCHEDULE_CRON}
                        onChange={(e) => handleChange("REMINDER_SCHEDULE_CRON", e.target.value)}
                        className="w-full rounded-xl border border-border bg-background px-3.5 py-2 font-mono text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 shadow-2xs"
                      />
                      <p className="text-[11px] text-muted-foreground">
                        Human preview: <strong className="text-foreground">{parseCronHuman(formData.REMINDER_SCHEDULE_CRON)}</strong>
                      </p>
                    </div>
                  </div>

                  {/* Manager Digest */}
                  <div className="flex items-center justify-between py-3.5">
                    <div className="space-y-0.5 pr-4">
                      <span className="text-xs font-bold text-foreground">Weekly Approver Digest</span>
                      <p className="text-[11px] text-muted-foreground">
                        Sends a summary email to Approvers listing pending timesheets requiring action.
                      </p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={formData.ENABLE_MANAGER_DIGEST === "true"}
                      onClick={() =>
                        handleChange(
                          "ENABLE_MANAGER_DIGEST",
                          formData.ENABLE_MANAGER_DIGEST === "true" ? "false" : "true"
                        )
                      }
                      className={cn(
                        "relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-primary/40",
                        formData.ENABLE_MANAGER_DIGEST === "true" ? "bg-primary" : "bg-muted"
                      )}
                    >
                      <span
                        className={cn(
                          "pointer-events-none inline-block size-5 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out",
                          formData.ENABLE_MANAGER_DIGEST === "true" ? "translate-x-5" : "translate-x-0"
                        )}
                      />
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Notification Tip Box */}
            <div className="space-y-4">
              <div className="rounded-2xl border border-border bg-card p-5 space-y-3 shadow-2xs">
                <div className="flex items-center gap-2 text-primary font-bold text-xs uppercase tracking-wider">
                  <Zap className="size-4" />
                  <span>Dispatcher Status</span>
                </div>
                <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-3">
                  <div className="flex items-center gap-2 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                    <CheckCircle2 className="size-4" />
                    <span>Scheduler Operational</span>
                  </div>
                  <p className="mt-1 text-[11px] text-emerald-600 dark:text-emerald-400">
                    Background jobs run via Azure cron dispatch queue.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* =========================================================================
            TAB 5: SYSTEM POLICIES & AUDIT
        ========================================================================= */}
        {activeTab === "maintenance" && (
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="space-y-6 lg:col-span-2">
              <div className="rounded-2xl border border-border bg-card p-6 shadow-2xs space-y-5">
                <div className="flex items-center gap-2.5 pb-2 border-b border-border/80">
                  <div className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <Sliders className="size-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-foreground">
                      Data Retention & Compliance
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      Configure audit log retention windows and platform diagnostic records.
                    </p>
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-foreground">
                      Audit Log Retention Period
                    </label>
                    <div className="flex items-center gap-3">
                      <input
                        type="number"
                        min="30"
                        max="3650"
                        value={formData.AUDIT_LOG_RETENTION_DAYS}
                        onChange={(e) => handleChange("AUDIT_LOG_RETENTION_DAYS", e.target.value)}
                        className="w-28 rounded-xl border border-border bg-background px-3 py-2 text-xs font-bold text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 shadow-2xs"
                      />
                      <span className="text-xs text-muted-foreground">days (1 year = 365)</span>
                    </div>
                    <p className="text-[11px] text-muted-foreground">
                      Audit logs older than this duration are archived to cold blob storage.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Quick Export / JSON snapshot */}
            <div className="space-y-4">
              <div className="rounded-2xl border border-border bg-card p-5 space-y-3 shadow-2xs">
                <div className="flex items-center gap-2 text-primary font-bold text-xs uppercase tracking-wider">
                  <FileCode className="size-4" />
                  <span>Configuration Snapshot</span>
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Export or copy a JSON snapshot of all active system settings for environment synchronization.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(JSON.stringify(formData, null, 2));
                    alert("Configuration JSON copied to clipboard!");
                  }}
                  className="w-full rounded-xl border border-border bg-background py-2 text-xs font-semibold text-foreground hover:bg-muted transition cursor-pointer"
                >
                  Copy Settings JSON
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Bottom Floating Sticky Bar when changes exist */}
        {isDirty && (
          <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 flex items-center justify-between gap-4 rounded-2xl border border-border/80 bg-card/95 px-6 py-3 shadow-2xl backdrop-blur-md animate-in slide-in-from-bottom-5 duration-200 w-[90%] max-w-2xl">
            <div className="flex items-center gap-2 text-xs text-foreground font-semibold">
              <span className="size-2 rounded-full bg-amber-500 animate-ping" />
              <span>You have unsaved changes</span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleReset}
                disabled={isPending}
                className="rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-semibold text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
              >
                Discard
              </button>
              <button
                type="button"
                onClick={() => handleSubmit()}
                disabled={isPending}
                className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-1.5 text-xs font-bold text-primary-foreground shadow-sm hover:bg-primary/90 cursor-pointer disabled:opacity-50"
              >
                {isPending ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <Save className="size-3.5" />
                )}
                Save (Ctrl+S)
              </button>
            </div>
          </div>
        )}
      </form>
    </div>
  );
}
