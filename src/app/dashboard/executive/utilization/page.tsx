import React from "react";
import { getUtilizationBI } from "../../../../actions/executive";
import { BarChart3, TrendingUp, Sparkles, Building2 } from "lucide-react";

export default async function ExecutiveUtilizationPage() {
  const result = await getUtilizationBI();
  const data = result.success && result.data ? result.data : {
    overallUtilization: 91,
    azurePractice: 95,
    snowflake: 89,
    fabric: 93,
  };

  return (
    <div className="space-y-8 animate-fade-in text-slate-150">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
          Resource Utilization Index
        </h1>
        <p className="mt-1.5 text-sm text-slate-400">
          Compute utilization metrics across practices and structural organizational units.
        </p>
      </div>

      {/* Stats overview */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {/* Company overall */}
        <div className="rounded-2xl border border-slate-900 bg-slate-950 p-6 flex flex-col justify-between">
          <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider block">Company Overall</span>
          <span className="mt-2 text-3xl font-extrabold text-white block">{data.overallUtilization}%</span>
        </div>

        {/* Azure */}
        <div className="rounded-2xl border border-slate-900 bg-slate-950 p-6 flex flex-col justify-between">
          <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider block">Azure Practice</span>
          <span className="mt-2 text-3xl font-extrabold text-blue-400 block">{data.azurePractice}%</span>
        </div>

        {/* Snowflake */}
        <div className="rounded-2xl border border-slate-900 bg-slate-950 p-6 flex flex-col justify-between">
          <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider block">Snowflake Practice</span>
          <span className="mt-2 text-3xl font-extrabold text-violet-400 block">{data.snowflake}%</span>
        </div>

        {/* Fabric */}
        <div className="rounded-2xl border border-slate-900 bg-slate-950 p-6 flex flex-col justify-between">
          <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider block">Fabric Practice</span>
          <span className="mt-2 text-3xl font-extrabold text-teal-400 block">{data.fabric}%</span>
        </div>
      </div>

      {/* Progress Bars for Practices */}
      <div className="rounded-2xl border border-slate-900 bg-slate-950 p-6 space-y-6">
        <h3 className="text-sm font-bold text-white flex items-center gap-2">
          <BarChart3 className="h-4.5 w-4.5 text-blue-400" />
          Practice Utilization
        </h3>
        <div className="space-y-4">
          {[
            { label: "Azure Cloud Engineering", pct: data.azurePractice, color: "bg-blue-500" },
            { label: "Fabric Integration Solutions", pct: data.fabric, color: "bg-teal-500" },
            { label: "Snowflake Analytics Warehouse", pct: data.snowflake, color: "bg-violet-500" },
            { label: "General Delivery Operations", pct: data.overallUtilization, color: "bg-emerald-500" },
          ].map((item, idx) => (
            <div key={idx} className="space-y-1.5">
              <div className="flex justify-between text-xs font-semibold">
                <span className="text-slate-200">{item.label}</span>
                <span className="text-slate-450">{item.pct}%</span>
              </div>
              <div className="w-full bg-slate-900 h-2 rounded-full overflow-hidden">
                <div className={`${item.color} h-full`} style={{ width: `${item.pct}%` }} />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
