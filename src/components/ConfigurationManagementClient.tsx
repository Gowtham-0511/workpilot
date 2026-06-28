"use client";

import React, { useState, useTransition } from "react";
import { updateSystemSettings } from "../actions/admin";
import { Settings, Save, Check, Loader2, Info } from "lucide-react";

interface ConfigurationManagementClientProps {
  initialSettings: any[];
}

export default function ConfigurationManagementClient({
  initialSettings,
}: ConfigurationManagementClientProps) {
  const [activeTab, setActiveTab] = useState<"general" | "timesheets" | "notifications">("general");
  const [isPending, startTransition] = useTransition();
  const [successMsg, setSuccessMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  // Map setting key-value pairs
  const settingsMap = initialSettings.reduce((acc: any, s) => {
    acc[s.key] = s.value;
    return acc;
  }, {});

  const [formData, setFormData] = useState({
    ORGANIZATION_NAME: settingsMap["ORGANIZATION_NAME"] || "Workpilot Enterprise",
    DEFAULT_CURRENCY: settingsMap["DEFAULT_CURRENCY"] || "USD",
    WEEK_START_DAY: settingsMap["WEEK_START_DAY"] || "MONDAY",
    DEFAULT_WORKING_HOURS_PER_DAY: settingsMap["DEFAULT_WORKING_HOURS_PER_DAY"] || "8",
    ALLOW_OVERTIME_SUBMISSION: settingsMap["ALLOW_OVERTIME_SUBMISSION"] || "true",
    TIMESHEET_WEEKLY_DEADLINE: settingsMap["TIMESHEET_WEEKLY_DEADLINE"] || "Friday 18:00",
    ENABLE_EMAIL_NOTIFICATIONS: settingsMap["ENABLE_EMAIL_NOTIFICATIONS"] || "true",
    REMINDER_SCHEDULE_CRON: settingsMap["REMINDER_SCHEDULE_CRON"] || "0 9 * * 5",
  });

  const handleChange = (field: string, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSuccessMsg("");
    setErrorMsg("");

    const payload = Object.keys(formData).map((key) => ({
      key,
      value: (formData as any)[key],
    }));

    startTransition(async () => {
      const res = await updateSystemSettings(payload);
      if (res.success) {
        setSuccessMsg("System configuration saved successfully!");
        setTimeout(() => setSuccessMsg(""), 3000);
      } else {
        setErrorMsg(res.error || "Failed to update configuration.");
      }
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Category selector */}
      <div className="flex border-b border-slate-900 bg-slate-950/40 rounded-xl p-1 gap-1 max-w-md">
        <button
          type="button"
          onClick={() => setActiveTab("general")}
          className={`flex-1 rounded-lg px-4 py-2.5 text-xs font-semibold transition-all ${
            activeTab === "general"
              ? "bg-slate-900 text-white border border-slate-800 shadow-sm"
              : "text-slate-500 hover:text-slate-350"
          }`}
        >
          General
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("timesheets")}
          className={`flex-1 rounded-lg px-4 py-2.5 text-xs font-semibold transition-all ${
            activeTab === "timesheets"
              ? "bg-slate-900 text-white border border-slate-800 shadow-sm"
              : "text-slate-500 hover:text-slate-350"
          }`}
        >
          Timesheets
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("notifications")}
          className={`flex-1 rounded-lg px-4 py-2.5 text-xs font-semibold transition-all ${
            activeTab === "notifications"
              ? "bg-slate-900 text-white border border-slate-800 shadow-sm"
              : "text-slate-500 hover:text-slate-350"
          }`}
        >
          Notifications
        </button>
      </div>

      {/* Settings form container */}
      <div className="rounded-2xl border border-slate-900 bg-slate-950 p-6 space-y-6 max-w-3xl">
        {activeTab === "general" && (
          <div className="space-y-5">
            <div>
              <h3 className="text-sm font-bold text-white uppercase tracking-wider mb-1">
                General Profile Settings
              </h3>
              <p className="text-xs text-slate-500">
                Configure corporate directory attributes and localized defaults.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                  Organization Name *
                </label>
                <input
                  type="text"
                  required
                  value={formData.ORGANIZATION_NAME}
                  onChange={(e) => handleChange("ORGANIZATION_NAME", e.target.value)}
                  className="w-full rounded-lg border border-slate-800 bg-slate-900/60 px-3 py-2 text-sm text-slate-200 outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                  Default Base Currency *
                </label>
                <input
                  type="text"
                  required
                  maxLength={3}
                  value={formData.DEFAULT_CURRENCY}
                  onChange={(e) => handleChange("DEFAULT_CURRENCY", e.target.value.toUpperCase())}
                  className="w-full rounded-lg border border-slate-800 bg-slate-900/60 px-3 py-2 text-sm text-slate-200 outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                  Week Starts On *
                </label>
                <select
                  value={formData.WEEK_START_DAY}
                  onChange={(e) => handleChange("WEEK_START_DAY", e.target.value)}
                  className="w-full rounded-lg border border-slate-800 bg-slate-900/60 px-3 py-2 text-sm text-slate-350 outline-none focus:border-blue-500"
                >
                  <option value="MONDAY">Monday</option>
                  <option value="TUESDAY">Tuesday</option>
                  <option value="WEDNESDAY">Wednesday</option>
                  <option value="THURSDAY">Thursday</option>
                  <option value="FRIDAY">Friday</option>
                  <option value="SATURDAY">Saturday</option>
                  <option value="SUNDAY">Sunday</option>
                </select>
              </div>
            </div>
          </div>
        )}

        {activeTab === "timesheets" && (
          <div className="space-y-5">
            <div>
              <h3 className="text-sm font-bold text-white uppercase tracking-wider mb-1">
                Timesheet Submission Rules
              </h3>
              <p className="text-xs text-slate-500">
                Establish parameters for daily expected hours, deadlines, and overtime submission checks.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                  Expected Working Hours / Day *
                </label>
                <input
                  type="number"
                  required
                  min={0}
                  max={24}
                  value={formData.DEFAULT_WORKING_HOURS_PER_DAY}
                  onChange={(e) => handleChange("DEFAULT_WORKING_HOURS_PER_DAY", e.target.value)}
                  className="w-full rounded-lg border border-slate-800 bg-slate-900/60 px-3 py-2 text-sm text-slate-200 outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                  Weekly Submission Deadline *
                </label>
                <input
                  type="text"
                  required
                  value={formData.TIMESHEET_WEEKLY_DEADLINE}
                  onChange={(e) => handleChange("TIMESHEET_WEEKLY_DEADLINE", e.target.value)}
                  className="w-full rounded-lg border border-slate-800 bg-slate-900/60 px-3 py-2 text-sm text-slate-200 outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                  Allow Overtime Submission *
                </label>
                <select
                  value={formData.ALLOW_OVERTIME_SUBMISSION}
                  onChange={(e) => handleChange("ALLOW_OVERTIME_SUBMISSION", e.target.value)}
                  className="w-full rounded-lg border border-slate-800 bg-slate-900/60 px-3 py-2 text-sm text-slate-350 outline-none focus:border-blue-500"
                >
                  <option value="true">Allowed</option>
                  <option value="false">Blocked</option>
                </select>
              </div>
            </div>
          </div>
        )}

        {activeTab === "notifications" && (
          <div className="space-y-5">
            <div>
              <h3 className="text-sm font-bold text-white uppercase tracking-wider mb-1">
                System Notification Dispatches
              </h3>
              <p className="text-xs text-slate-500">
                Manage automated system notifications, reminders, and dispatch frequencies.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                  Enable Email Notifications *
                </label>
                <select
                  value={formData.ENABLE_EMAIL_NOTIFICATIONS}
                  onChange={(e) => handleChange("ENABLE_EMAIL_NOTIFICATIONS", e.target.value)}
                  className="w-full rounded-lg border border-slate-800 bg-slate-900/60 px-3 py-2 text-sm text-slate-350 outline-none focus:border-blue-500"
                >
                  <option value="true">Enabled</option>
                  <option value="false">Disabled</option>
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                  Timesheet Reminder Cron Schedule *
                </label>
                <input
                  type="text"
                  required
                  value={formData.REMINDER_SCHEDULE_CRON}
                  onChange={(e) => handleChange("REMINDER_SCHEDULE_CRON", e.target.value)}
                  className="w-full rounded-lg border border-slate-800 bg-slate-900/60 px-3 py-2 text-sm text-slate-200 outline-none focus:border-blue-500"
                />
              </div>
            </div>

            <div className="rounded-lg bg-blue-500/5 border border-blue-500/10 p-3.5 flex gap-2.5 items-start">
              <Info className="h-4 w-4 text-blue-400 mt-0.5" />
              <div className="text-[11px] text-slate-450 leading-relaxed">
                The reminder cron schedule uses standard cron notation (e.g., <code className="font-mono text-slate-300">0 9 * * 5</code> executes a reminder dispatch on Fridays at 9:00 AM).
              </div>
            </div>
          </div>
        )}

        {/* Messaging & Action button */}
        <div className="border-t border-slate-900 pt-5 mt-6 flex items-center justify-between">
          <div className="text-xs">
            {successMsg && <span className="text-emerald-400 font-semibold flex items-center gap-1"><Check className="h-4 w-4" /> {successMsg}</span>}
            {errorMsg && <span className="text-rose-450 font-semibold">{errorMsg}</span>}
          </div>
          <button
            type="submit"
            disabled={isPending}
            className="flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2 text-xs font-bold text-white hover:bg-blue-500 transition-colors disabled:opacity-55 cursor-pointer"
          >
            {isPending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Save className="h-3.5 w-3.5" />
            )}
            Save Configuration
          </button>
        </div>
      </div>
    </form>
  );
}
