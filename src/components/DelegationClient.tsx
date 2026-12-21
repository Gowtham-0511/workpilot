"use client";

import React, { useState } from "react";
import { withBasePath } from "@/lib/basePath";
import { CheckCircle2, AlertCircle, Plus, Calendar, Trash2 } from "lucide-react";

interface DelegationClientProps {
  delegations: any[];
  users: { id: string; displayName: string }[];
  delegatorId: string;
}

export default function DelegationClient({
  delegations: initialDelegations,
  users,
  delegatorId
}: DelegationClientProps) {
  const [delegations, setDelegations] = useState(initialDelegations);
  const [delegateeId, setDelegateeId] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!delegateeId || !fromDate || !toDate) return;
    if (toDate < fromDate) {
      setMessage({ type: "error", text: "To Date must be on or after From Date" });
      return;
    }

    setLoading(true);
    setMessage(null);
    try {
      const res = await fetch(withBasePath("/api/approvals"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          actionType: "DELEGATE",
          delegateeId,
          fromDate,
          toDate
        })
      });

      const data = await res.json();
      if (!res.ok || data.error) {
        throw new Error(data.error || "Failed to create delegation");
      }

      const delegateeName = users.find(u => u.id === delegateeId)?.displayName || "Unknown";
      
      setDelegations(prev => [
        {
          id: data.data.id,
          delegateeName,
          fromDate: new Date(data.data.fromDate),
          toDate: new Date(data.data.toDate),
          isActive: true
        },
        ...prev
      ]);

      setDelegateeId("");
      setFromDate("");
      setToDate("");
      setMessage({ type: "success", text: "Approval authority delegated successfully." });
    } catch (err: any) {
      setMessage({ type: "error", text: err.message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
      {/* Create Delegation Form */}
      <div className="rounded-2xl border border-slate-900 bg-slate-950 p-6 h-fit space-y-6">
        <h3 className="text-md font-bold text-white flex items-center gap-2">
          <Plus className="h-4 w-4 text-blue-400" />
          New Delegation Rule
        </h3>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-500 uppercase">Delegate To</label>
            <select
              value={delegateeId}
              onChange={(e) => setDelegateeId(e.target.value)}
              required
              className="w-full rounded-xl border border-slate-900 bg-slate-900/40 px-3.5 py-3 text-xs text-white focus:outline-none focus:border-blue-500"
            >
              <option value="">Select Colleague...</option>
              {users.map(u => (
                <option key={u.id} value={u.id}>{u.displayName}</option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-500 uppercase">From Date</label>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => {
                setFromDate(e.target.value);
                if (toDate && e.target.value > toDate) setToDate("");
              }}
              required
              className="w-full rounded-xl border border-slate-900 bg-slate-900/40 px-3.5 py-3 text-xs text-white focus:outline-none focus:border-blue-500"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-500 uppercase">To Date</label>
            <input
              type="date"
              value={toDate}
              min={fromDate || undefined}
              onChange={(e) => setToDate(e.target.value)}
              required
              className="w-full rounded-xl border border-slate-900 bg-slate-900/40 px-3.5 py-3 text-xs text-white focus:outline-none focus:border-blue-500"
            />
          </div>

          {message && (
            <div className={`rounded-xl border p-4 text-xs font-semibold flex items-center gap-2.5 ${
              message.type === "success" 
                ? "bg-emerald-950/20 border-emerald-900/60 text-emerald-400" 
                : "bg-rose-950/20 border-rose-900/60 text-rose-400"
            }`}>
              <AlertCircle className="h-4 w-4" />
              <span>{message.text}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 py-3 text-xs font-bold text-white transition-all disabled:opacity-50"
          >
            Delegate Authority
          </button>
        </form>
      </div>

      {/* Active Rules List */}
      <div className="lg:col-span-2 space-y-4">
        <h3 className="text-md font-bold text-white flex items-center gap-2">
          <Calendar className="h-4 w-4 text-indigo-400" />
          Active Delegations
        </h3>

        {delegations.length === 0 ? (
          <div className="rounded-2xl border border-slate-900 bg-slate-900/10 p-12 text-center">
            <CheckCircle2 className="mx-auto h-12 w-12 text-slate-700" />
            <h3 className="mt-4 text-sm font-bold text-white">No delegations set</h3>
            <p className="mt-1.5 text-xs text-slate-500">You are currently handling your own approvals.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {delegations.map((d) => (
              <div 
                key={d.id}
                className="rounded-2xl border border-slate-900 bg-slate-900/20 p-5 flex items-center justify-between gap-4"
              >
                <div>
                  <span className="text-[10px] font-semibold text-slate-500 block uppercase tracking-wider">Authorized Delegatee</span>
                  <h4 className="text-sm font-bold text-white mt-1">{d.delegateeName}</h4>
                  <p className="text-xs text-slate-400 mt-1.5">
                    Period: {new Date(d.fromDate).toLocaleDateString()} to {new Date(d.toDate).toLocaleDateString()}
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <span className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider border ${
                    d.isActive && new Date(d.toDate) >= new Date()
                      ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" 
                      : "bg-slate-800 text-slate-400 border-slate-700"
                  }`}>
                    {d.isActive && new Date(d.toDate) >= new Date() ? "Active" : "Expired"}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
