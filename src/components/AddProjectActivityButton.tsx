"use client";

import React, { useState, useTransition } from "react";
import { createProjectActivity } from "@/actions/dm";
import { Plus, X, Loader2 } from "lucide-react";

interface AddProjectActivityButtonProps {
  projectId: string;
}

export default function AddProjectActivityButton({ projectId }: AddProjectActivityButtonProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [name, setName] = useState("");
  const [billingType, setBillingType] = useState<"BILLABLE" | "NON_BILLABLE">("BILLABLE");
  const [description, setDescription] = useState("");
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    setError(null);
    startTransition(async () => {
      const res = await createProjectActivity({
        projectId,
        name: name.trim(),
        billingType,
        description: description.trim() || undefined,
      });

      if (res.success) {
        setIsOpen(false);
        setName("");
        setBillingType("BILLABLE");
        setDescription("");
      } else {
        setError(res.error || "Failed to add activity");
      }
    });
  };

  return (
    <>
      <button
        onClick={() => setIsOpen(true)}
        className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-emerald-400 bg-emerald-950/20 border border-emerald-800/30 rounded-lg hover:bg-emerald-950/40 hover:text-emerald-300 transition-colors"
      >
        <Plus className="h-3.5 w-3.5" />
        Add Activity
      </button>

      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-white">Add WBS Activity</h3>
              <button
                onClick={() => setIsOpen(false)}
                className="p-1 rounded-lg text-slate-500 hover:bg-slate-800 hover:text-white transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="p-3 text-xs rounded-lg bg-rose-950/20 border border-rose-900/30 text-rose-400">
                  ⚠️ {error}
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-xs text-slate-400 uppercase tracking-wider block font-semibold">Activity Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Code Review, System Testing"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-slate-950 border border-slate-800 rounded-lg text-white focus:outline-none focus:ring-1 focus:ring-emerald-500"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs text-slate-400 uppercase tracking-wider block font-semibold">Billing Type</label>
                <select
                  value={billingType}
                  onChange={(e) => setBillingType(e.target.value as any)}
                  className="w-full px-3 py-2 text-sm bg-slate-950 border border-slate-800 rounded-lg text-white focus:outline-none focus:ring-1 focus:ring-emerald-500"
                >
                  <option value="BILLABLE">Billable</option>
                  <option value="NON_BILLABLE">Non-Billable</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs text-slate-400 uppercase tracking-wider block font-semibold">Description</label>
                <textarea
                  placeholder="Describe this WBS activity scope..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={3}
                  className="w-full px-3 py-2 text-sm bg-slate-950 border border-slate-800 rounded-lg text-white focus:outline-none focus:ring-1 focus:ring-emerald-500 resize-none"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  disabled={isPending}
                  className="px-4 py-2 text-xs font-semibold text-slate-400 border border-slate-800 hover:bg-slate-850 hover:text-white rounded-lg transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending || !name.trim()}
                  className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 rounded-lg transition-all shadow-lg shadow-emerald-500/10 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isPending && <Loader2 className="h-3 w-3 animate-spin" />}
                  Add Activity
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
