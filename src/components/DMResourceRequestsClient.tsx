"use client";

import React, { useState } from "react";
import { UserPlus, Inbox, Briefcase, Calendar, AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";

function priorityActive(prio: string) {
  switch (prio) {
    case "HIGH":
      return "border-destructive/50 bg-destructive/10 text-destructive";
    case "MEDIUM":
      return "border-warning/50 bg-warning/10 text-warning";
    default:
      return "border-primary/50 bg-primary/10 text-primary";
  }
}

function statusBadge(status: string) {
  switch (status) {
    case "APPROVED":
      return "border-success/30 bg-success/10 text-success";
    case "PENDING":
      return "border-warning/30 bg-warning/10 text-warning";
    default:
      return "border-destructive/30 bg-destructive/10 text-destructive";
  }
}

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

const FIELD =
  "w-full rounded-lg border border-border bg-background px-3.5 py-2.5 text-foreground transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring/40";
const FIELD_LABEL =
  "block font-clock text-[0.58rem] font-semibold uppercase tracking-[0.12em] text-muted-foreground";

interface DMResourceRequestsClientProps {
  initialRequests: any[];
  projects: { id: string; name: string }[];
  designations: { id: string; name: string }[];
  preselectedProjectId?: string;
}

export default function DMResourceRequestsClient({
  initialRequests,
  projects,
  designations,
  preselectedProjectId = ""
}: DMResourceRequestsClientProps) {
  const [requests, setRequests] = useState(initialRequests);
  const [projectId, setProjectId] = useState(preselectedProjectId);
  const [designationId, setDesignationId] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [experienceYears, setExperienceYears] = useState(3);
  const [priority, setPriority] = useState<"HIGH" | "MEDIUM" | "LOW">("MEDIUM");

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!projectId || !designationId) {
      setMessage({ type: "error", text: "Please select both a project and a role." });
      return;
    }

    setLoading(true);
    setMessage(null);
    try {
      const res = await fetch("/api/dm/resource-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId,
          designationId,
          quantity: Number(quantity),
          experienceYears: Number(experienceYears),
          priority,
        }),
      });

      const data = await res.json();
      if (!res.ok || data.error) {
        throw new Error(data.error || "Failed to submit resource request");
      }

      setMessage({ type: "success", text: "Resource request submitted successfully to TMG." });
      
      // Prepend to requests list
      // Populate name keys so UI renders properly
      const matchedProj = projects.find(p => p.id === projectId);
      const matchedDes = designations.find(d => d.id === designationId);
      const newReq = {
        ...data,
        project: { name: matchedProj?.name || "Project" },
        designation: { name: matchedDes?.name || "Role" },
        createdAt: new Date().toISOString()
      };
      setRequests(prev => [newReq, ...prev]);

      // Reset form fields
      setDesignationId("");
      setQuantity(1);
      setExperienceYears(3);
      setPriority("MEDIUM");
    } catch (err: any) {
      setMessage({ type: "error", text: err.message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
      {/* Request form */}
      <div className="h-max rounded-xl border border-border bg-card p-6 shadow-sm">
        <h2 className="mb-5 flex items-center gap-2 font-display text-base font-semibold text-foreground">
          <UserPlus className="size-5 text-primary" />
          Request Resource
        </h2>

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div className="space-y-1.5">
            <label htmlFor="rr-project" className={FIELD_LABEL}>
              Project
            </label>
            <select
              id="rr-project"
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

          <div className="space-y-1.5">
            <label htmlFor="rr-role" className={FIELD_LABEL}>
              Required Role
            </label>
            <select
              id="rr-role"
              value={designationId}
              onChange={(e) => setDesignationId(e.target.value)}
              className={FIELD}
              required
            >
              <option value="">Select Role / Designation</option>
              {designations.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="rr-quantity" className={FIELD_LABEL}>
                Quantity
              </label>
              <input
                id="rr-quantity"
                type="number"
                min="1"
                max="10"
                value={quantity}
                onChange={(e) => setQuantity(Number(e.target.value))}
                className={cn(FIELD, "tabular-nums")}
                required
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="rr-experience" className={FIELD_LABEL}>
                Min Experience (Yrs)
              </label>
              <input
                id="rr-experience"
                type="number"
                min="0"
                max="25"
                value={experienceYears}
                onChange={(e) => setExperienceYears(Number(e.target.value))}
                className={cn(FIELD, "tabular-nums")}
                required
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <span className={FIELD_LABEL}>Priority</span>
            <div className="grid grid-cols-3 gap-2">
              {["LOW", "MEDIUM", "HIGH"].map((prio) => {
                const isActive = priority === prio;
                return (
                  <button
                    key={prio}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => setPriority(prio as any)}
                    className={cn(
                      "rounded-lg border px-3 py-2 text-center font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
                      isActive
                        ? priorityActive(prio)
                        : "border-border bg-background text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                    )}
                  >
                    {prio}
                  </button>
                );
              })}
            </div>
          </div>

          {message && (
            <div
              role="status"
              aria-live="polite"
              className={cn(
                "flex items-center gap-2 rounded-lg border p-3 font-medium",
                message.type === "success"
                  ? "border-success/30 bg-success/10 text-success"
                  : "border-destructive/30 bg-destructive/10 text-destructive"
              )}
            >
              <AlertCircle className="size-4 shrink-0" />
              <span>{message.text}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-primary py-3 text-xs font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 active:scale-[0.99] disabled:opacity-50"
          >
            {loading ? "Submitting…" : "Submit Request to TMG"}
          </button>
        </form>
      </div>

      {/* Requests list */}
      <div className="space-y-5 rounded-xl border border-border bg-card p-6 shadow-sm lg:col-span-2">
        <div className="flex items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 font-display text-base font-semibold text-foreground">
            <Briefcase className="size-5 text-primary" />
            Submitted Staffing Requests
          </h2>
          {requests.length > 0 && (
            <span className="font-clock text-[0.62rem] uppercase tracking-[0.1em] text-muted-foreground">
              {requests.length} total
            </span>
          )}
        </div>

        {requests.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-border bg-muted/20 py-12 text-center">
            <div className="flex size-12 items-center justify-center rounded-full bg-muted">
              <Inbox className="size-6 text-muted-foreground" />
            </div>
            <h3 className="font-display text-sm font-semibold text-foreground">No requests yet</h3>
            <p className="text-xs text-muted-foreground">
              Staffing requirements you submit will appear here.
            </p>
          </div>
        ) : (
          <div className="wp-scroll max-h-[520px] space-y-3 overflow-y-auto pr-1">
            {requests.map((req) => (
              <div
                key={req.id}
                className="flex flex-col justify-between gap-4 rounded-lg border border-border bg-muted/20 p-4 sm:flex-row sm:items-center"
              >
                <div className="min-w-0">
                  <span className="block text-sm font-semibold text-foreground">
                    {req.designation.name}{" "}
                    <span className="text-muted-foreground">
                      ({req.quantity} position{req.quantity > 1 ? "s" : ""})
                    </span>
                  </span>
                  <span className="mt-1 block text-xs font-medium text-muted-foreground">
                    Project: {req.project.name}
                  </span>
                  <span className="block text-[0.7rem] text-muted-foreground">
                    Experience: {req.experienceYears}+ years
                  </span>
                  <div className="mt-2.5 flex items-center gap-2.5">
                    <span
                      className={cn(
                        "inline-flex rounded border px-1.5 py-0.5 text-[0.6rem] font-semibold uppercase tracking-wide",
                        priorityBadge(req.priority)
                      )}
                    >
                      {req.priority}
                    </span>
                    <span className="flex items-center gap-1 font-clock text-[0.6rem] uppercase tracking-[0.08em] text-muted-foreground">
                      <Calendar className="size-3.5" />
                      {new Date(req.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                </div>

                <span
                  className={cn(
                    "inline-flex shrink-0 items-center rounded-full border px-2.5 py-0.5 text-xs font-medium uppercase tracking-wide",
                    statusBadge(req.status)
                  )}
                >
                  {req.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
