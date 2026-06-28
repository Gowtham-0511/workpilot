"use client";

import React, { useState } from "react";
import { UserMinus, AlertCircle, Calendar, MessageSquare, ArrowRight, AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";

const FIELD =
  "w-full rounded-lg border border-border bg-background px-3.5 py-2.5 text-foreground transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring/40";
const FIELD_LABEL =
  "flex items-center gap-1.5 font-clock text-[0.58rem] font-semibold uppercase tracking-[0.12em] text-muted-foreground";

interface DMReleaseClientProps {
  employees: { id: string; name: string }[];
  projects: { id: string; name: string }[];
  preselectedEmployeeId?: string;
  preselectedProjectId?: string;
}

export default function DMReleaseClient({
  employees,
  projects,
  preselectedEmployeeId = "",
  preselectedProjectId = ""
}: DMReleaseClientProps) {
  const [employeeId, setEmployeeId] = useState(preselectedEmployeeId);
  const [projectId, setProjectId] = useState(preselectedProjectId);
  const [releaseDate, setReleaseDate] = useState(new Date().toISOString().split("T")[0]);
  const [reason, setReason] = useState("Project Completed");

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!employeeId || !projectId) {
      setMessage({ type: "error", text: "Please select both an employee and a project." });
      return;
    }

    setLoading(true);
    setMessage(null);
    try {
      const res = await fetch("/api/dm/release-employee", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          employeeId,
          projectId,
          releaseDate,
          reason,
        }),
      });

      const data = await res.json();
      if (!res.ok || data.error) {
        throw new Error(data.error || "Failed to process release request");
      }

      setMessage({ 
        type: "success", 
        text: "Employee successfully released from the project allocation. The resource is now placed on the TMG Bench." 
      });
      
      // Reset form (except date)
      setEmployeeId("");
      setProjectId("");
      setReason("Project Completed");
    } catch (err: any) {
      setMessage({ type: "error", text: err.message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl rounded-xl border border-border bg-card p-6 shadow-sm sm:p-8">
      <h2 className="mb-6 flex items-center gap-2 font-display text-lg font-semibold text-foreground">
        <span className="flex size-9 items-center justify-center rounded-lg bg-destructive/10">
          <UserMinus className="size-5 text-destructive" />
        </span>
        Release Resource Form
      </h2>

      <form onSubmit={handleSubmit} className="space-y-5 text-xs">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {/* Project */}
          <div className="space-y-1.5">
            <label htmlFor="rel-project" className={FIELD_LABEL}>
              Project
            </label>
            <select
              id="rel-project"
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
              className={FIELD}
              required
            >
              <option value="">Select Project</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          {/* Employee */}
          <div className="space-y-1.5">
            <label htmlFor="rel-employee" className={FIELD_LABEL}>
              Employee
            </label>
            <select
              id="rel-employee"
              value={employeeId}
              onChange={(e) => setEmployeeId(e.target.value)}
              className={FIELD}
              required
            >
              <option value="">Select Employee</option>
              {employees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Release date */}
        <div className="space-y-1.5">
          <label htmlFor="rel-date" className={FIELD_LABEL}>
            <Calendar className="size-3.5" />
            Release Effective Date
          </label>
          <input
            id="rel-date"
            type="date"
            value={releaseDate}
            onChange={(e) => setReleaseDate(e.target.value)}
            className={cn(FIELD, "tabular-nums")}
            required
          />
        </div>

        {/* Reason */}
        <div className="space-y-1.5">
          <label htmlFor="rel-reason" className={FIELD_LABEL}>
            <MessageSquare className="size-3.5" />
            Reason for Release
          </label>
          <textarea
            id="rel-reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Project completed, resigned, budget reduction, roll-off…"
            rows={4}
            className={cn(FIELD, "placeholder:text-muted-foreground")}
            required
          />
        </div>

        {/* Consequence notice */}
        <div className="flex items-start gap-2.5 rounded-lg border border-warning/30 bg-warning/10 p-3 text-warning">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          <span>
            Releasing this resource ends the active allocation and moves the employee onto the TMG
            bench, effective from the date above.
          </span>
        </div>

        {message && (
          <div
            role="status"
            aria-live="polite"
            className={cn(
              "flex items-start gap-2.5 rounded-lg border p-4 font-medium",
              message.type === "success"
                ? "border-success/30 bg-success/10 text-success"
                : "border-destructive/30 bg-destructive/10 text-destructive"
            )}
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            <span>{message.text}</span>
          </div>
        )}

        <div className="flex justify-end gap-3 border-t border-border pt-4">
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg bg-destructive px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-destructive/90 active:scale-[0.99] disabled:opacity-50"
          >
            {loading ? "Releasing…" : "Submit Resource Release"}
            <ArrowRight className="size-3.5" />
          </button>
        </div>
      </form>
    </div>
  );
}
