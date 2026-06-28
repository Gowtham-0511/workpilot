"use client";

import React, { useState, useTransition } from "react";
import { releaseEmployeeFromDM } from "../actions/dm";
import { AlertCircle, CheckCircle2, Loader2, UserMinus } from "lucide-react";

interface AllocationMember {
  id: string;
  name: string;
}

interface ProjectData {
  id: string;
  projectCode: string;
  name: string;
  members: AllocationMember[];
}

interface FinanceReleaseClientProps {
  projects: ProjectData[];
}

export default function FinanceReleaseClient({ projects }: FinanceReleaseClientProps) {
  const [selectedProjectId, setSelectedProjectId] = useState(projects[0]?.id || "");
  const [selectedEmployeeId, setSelectedEmployeeId] = useState("");
  const [releaseDate, setReleaseDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [reason, setReason] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [isPending, startTransition] = useTransition();

  // Find active project and its members
  const activeProject = projects.find((p) => p.id === selectedProjectId);
  const members = activeProject?.members || [];

  // Update selected employee when project changes
  React.useEffect(() => {
    if (members.length > 0) {
      setSelectedEmployeeId(members[0].id);
    } else {
      setSelectedEmployeeId("");
    }
  }, [selectedProjectId, members]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");

    if (!selectedProjectId) {
      setErrorMsg("Please select a project.");
      return;
    }
    if (!selectedEmployeeId) {
      setErrorMsg("Please select an employee to release.");
      return;
    }
    if (!releaseDate) {
      setErrorMsg("Please specify a release date.");
      return;
    }
    if (!reason.trim()) {
      setErrorMsg("Please provide a reason for the release.");
      return;
    }

    startTransition(async () => {
      const res = await releaseEmployeeFromDM({
        projectId: selectedProjectId,
        employeeId: selectedEmployeeId,
        releaseDate,
        reason,
      });

      if (res.success) {
        setSuccessMsg("Employee successfully released and moved to the bench.");
        setReason("");
      } else {
        setErrorMsg(res.error || "Failed to release employee.");
      }
    });
  };

  return (
    <div className="mx-auto max-w-2xl rounded-2xl border border-border bg-card p-6 shadow-sm">
      <h2 className="flex items-center gap-2.5 font-display text-xl font-semibold text-foreground">
        <UserMinus className="size-5 text-destructive" />
        Release Project Member
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Select a project, choose an allocated team member, and specify the release details. The employee will be returned to the bench.
      </p>

      <form onSubmit={handleSubmit} className="mt-6 space-y-5 text-sm">
        {errorMsg && (
          <div className="flex items-center gap-2 rounded-lg border border-destructive/20 bg-destructive/5 p-4 text-xs text-destructive">
            <AlertCircle className="size-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {successMsg && (
          <div className="flex items-center gap-2 rounded-lg border border-success/20 bg-success/5 p-4 text-xs text-success">
            <CheckCircle2 className="size-4 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        <div className="space-y-1.5">
          <label className="block text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
            Project
          </label>
          <select
            value={selectedProjectId}
            onChange={(e) => setSelectedProjectId(e.target.value)}
            className="w-full rounded-lg border border-input bg-background px-3.5 py-2 text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 transition"
          >
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                [{p.projectCode}] {p.name}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label className="block text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
            Team Member
          </label>
          {members.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border bg-muted/20 py-2.5 text-center text-xs text-muted-foreground">
              No active allocations for this project.
            </div>
          ) : (
            <select
              value={selectedEmployeeId}
              onChange={(e) => setSelectedEmployeeId(e.target.value)}
              className="w-full rounded-lg border border-input bg-background px-3.5 py-2 text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 transition"
            >
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="space-y-1.5">
          <label className="block text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
            Release Date
          </label>
          <input
            type="date"
            value={releaseDate}
            onChange={(e) => setReleaseDate(e.target.value)}
            className="w-full rounded-lg border border-input bg-background px-3.5 py-2 text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 transition"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
            Reason
          </label>
          <textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. Project transition, allocation end, or bench transfer"
            rows={3}
            className="w-full rounded-lg border border-input bg-background px-3.5 py-2 text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 transition"
          />
        </div>

        <button
          type="submit"
          disabled={isPending || members.length === 0}
          className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-destructive px-4 py-2.5 font-semibold text-white shadow-sm transition hover:bg-destructive/90 disabled:opacity-50"
        >
          {isPending ? (
            <>
              <Loader2 className="size-4 animate-spin" /> Releasing…
            </>
          ) : (
            "Release from Project"
          )}
        </button>
      </form>
    </div>
  );
}
