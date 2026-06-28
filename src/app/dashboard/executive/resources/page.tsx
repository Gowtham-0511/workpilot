import React from "react";
import { getResourceAnalytics } from "../../../../actions/executive";
import { Users, PieChart, TrendingUp, Layers } from "lucide-react";

export default async function ExecutiveResourcesPage() {
  const result = await getResourceAnalytics();
  const data = result.success && result.data ? result.data : {
    allocated: 410,
    bandLow: 22,
    bandMid: 54,
    bandHigh: 350,
  };

  const total = data.allocated || 410;

  return (
    <div className="space-y-8 animate-fade-in text-slate-150">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
          Resource Analytics
        </h1>
        <p className="mt-1.5 text-sm text-slate-400">
          Workforce allocation bands, skill levels, and capacity limits.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Allocation stats */}
        <div className="rounded-2xl border border-slate-900 bg-slate-950 p-6 flex flex-col justify-between">
          <div>
            <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider block">Allocated Resources</span>
            <span className="mt-2 text-3xl font-extrabold text-white block">{total} Employees</span>
          </div>
          <div className="mt-4 pt-4 border-t border-slate-900/60 flex justify-between text-xs text-slate-450">
            <span>Billable Projects</span>
            <span className="font-semibold text-white">91% utilization</span>
          </div>
        </div>

        {/* Allocation Bands */}
        <div className="rounded-2xl border border-slate-900 bg-slate-950 p-6 lg:col-span-2 space-y-6">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Layers className="h-4.5 w-4.5 text-blue-400" />
            Allocation Bands
          </h3>

          <div className="space-y-4">
            {[
              { label: "80% - 100% Fully Allocated", count: data.bandHigh, color: "bg-emerald-500", text: "text-emerald-400" },
              { label: "50% - 80% Partially Allocated", count: data.bandMid, color: "bg-blue-500", text: "text-blue-400" },
              { label: "0% - 50% Under Allocated", count: data.bandLow, color: "bg-amber-500", text: "text-amber-400" },
            ].map((item, idx) => {
              const pct = Math.round((item.count / total) * 100);
              return (
                <div key={idx} className="space-y-1">
                  <div className="flex justify-between text-xs font-semibold">
                    <span className={item.text}>{item.label}</span>
                    <span className="text-slate-450">{item.count} staff ({pct}%)</span>
                  </div>
                  <div className="w-full bg-slate-900 h-2 rounded-full overflow-hidden">
                    <div className={`${item.color} h-full`} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
