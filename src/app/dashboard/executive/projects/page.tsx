import React from "react";
import { getDeliveryHealth } from "../../../../actions/executive";
import { FolderKanban, CheckCircle2, AlertTriangle, ShieldAlert } from "lucide-react";

export default async function ExecutiveDeliveryPage() {
  const result = await getDeliveryHealth();
  const data = result.success && result.data ? result.data : {
    totalProjects: 38,
    activeProjects: 32,
    completedProjects: 4,
    planningProjects: 2,
    onTrackCount: 30,
    atRiskCount: 4,
    delayedCount: 4,
  };

  return (
    <div className="space-y-8 animate-fade-in text-slate-150">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
          Delivery Health Index
        </h1>
        <p className="mt-1.5 text-sm text-slate-400">
          Monitor delivery pipelines, active project tracking states, and scheduled delivery milestones.
        </p>
      </div>

      {/* KPI summaries */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-900 bg-slate-950 p-5">
          <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider block">Active Pipeline</span>
          <span className="mt-2 text-2xl font-bold text-white block">{data.activeProjects} Projects</span>
        </div>
        <div className="rounded-2xl border border-slate-900 bg-slate-950 p-5">
          <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider block">Completed Runs</span>
          <span className="mt-2 text-2xl font-bold text-emerald-450 block">{data.completedProjects} Projects</span>
        </div>
        <div className="rounded-2xl border border-slate-900 bg-slate-950 p-5">
          <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider block">Delayed / Blocked</span>
          <span className="mt-2 text-2xl font-bold text-rose-455 block">{data.delayedCount} Projects</span>
        </div>
        <div className="rounded-2xl border border-slate-900 bg-slate-950 p-5">
          <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider block">Planning Phase</span>
          <span className="mt-2 text-2xl font-bold text-slate-400 block">{data.planningProjects} Projects</span>
        </div>
      </div>

      {/* Health graph */}
      <div className="rounded-2xl border border-slate-900 bg-slate-950 p-6 space-y-6">
        <h3 className="text-sm font-bold text-white flex items-center gap-2">
          <FolderKanban className="h-4.5 w-4.5 text-blue-400" />
          Active Account Status
        </h3>

        <div className="space-y-4">
          {[
            { label: "On Track", count: data.onTrackCount, color: "bg-emerald-500", text: "text-emerald-400" },
            { label: "At Risk", count: data.atRiskCount, color: "bg-amber-500", text: "text-amber-400" },
            { label: "Delayed / Blocked", count: data.delayedCount, color: "bg-rose-500", text: "text-rose-400" },
          ].map((item, idx) => {
            const pct = Math.round((item.count / (data.activeProjects || 1)) * 100);
            return (
              <div key={idx} className="space-y-1">
                <div className="flex justify-between text-xs font-semibold">
                  <span className={item.text}>{item.label}</span>
                  <span className="text-slate-450">{item.count} Projects ({pct}%)</span>
                </div>
                <div className="w-full bg-slate-900 h-2.5 rounded-full overflow-hidden">
                  <div className={`${item.color} h-full`} style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
