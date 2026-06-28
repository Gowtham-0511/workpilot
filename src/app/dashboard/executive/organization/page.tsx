import React from "react";
import { getOrganizationAnalytics } from "../../../../actions/executive";
import { Building2, Globe, Sparkles, Layers } from "lucide-react";

export default async function ExecutiveOrganizationPage() {
  const result = await getOrganizationAnalytics();
  const data = result.success && result.data ? result.data : {
    countryBreakdown: [
      { name: "India", value: 285 },
      { name: "USA", value: 42 },
      { name: "Canada", value: 38 },
      { name: "Singapore", value: 27 },
      { name: "UAE", value: 34 },
    ],
    departmentBreakdown: [
      { name: "Data Engineering", value: 186 },
      { name: "Cloud Infrastructure", value: 114 },
      { name: "QA & Testing", value: 80 },
      { name: "Admin & Operations", value: 46 },
    ],
    designationBreakdown: [
      { name: "Data Engineer", value: 120 },
      { name: "Architect", value: 35 },
      { name: "Delivery Manager", value: 18 },
      { name: "Consultant", value: 253 },
    ],
  };

  const totalEmployees = data.countryBreakdown.reduce((sum, item) => sum + item.value, 0);

  return (
    <div className="space-y-8 animate-fade-in text-slate-150">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
          Organization Directory & Demographics
        </h1>
        <p className="mt-1.5 text-sm text-slate-400">
          Demographic summaries, international branch staff ratios, and departmental groupings.
        </p>
      </div>

      {/* Headcount overview */}
      <div className="rounded-2xl border border-slate-900 bg-slate-950 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider block">Global Workforce</span>
          <span className="mt-1.5 text-3xl font-extrabold text-white block">{totalEmployees} Active staff</span>
        </div>
        <div className="h-10 w-10 rounded-lg bg-blue-500/10 flex items-center justify-center border border-blue-500/20 text-blue-400">
          <Building2 className="h-5 w-5" />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Country breakdown */}
        <div className="rounded-2xl border border-slate-900 bg-slate-950 p-6 space-y-6">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Globe className="h-4.5 w-4.5 text-blue-400" />
            Branch Office Ratios
          </h3>
          <div className="space-y-4">
            {data.countryBreakdown.map((item, idx) => {
              const pct = Math.round((item.value / totalEmployees) * 100);
              return (
                <div key={idx} className="space-y-1.5">
                  <div className="flex justify-between text-xs font-semibold">
                    <span className="text-slate-200">{item.name}</span>
                    <span className="text-slate-450">{item.value} ({pct}%)</span>
                  </div>
                  <div className="w-full bg-slate-900 h-2 rounded-full overflow-hidden">
                    <div className="bg-blue-500 h-full" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Department breakdown */}
        <div className="rounded-2xl border border-slate-900 bg-slate-950 p-6 space-y-6">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Layers className="h-4.5 w-4.5 text-violet-400" />
            Department Allocations
          </h3>
          <div className="space-y-4">
            {data.departmentBreakdown.map((item, idx) => {
              const pct = Math.round((item.value / totalEmployees) * 100);
              return (
                <div key={idx} className="space-y-1.5">
                  <div className="flex justify-between text-xs font-semibold">
                    <span className="text-slate-200">{item.name}</span>
                    <span className="text-slate-450">{item.value} ({pct}%)</span>
                  </div>
                  <div className="w-full bg-slate-900 h-2 rounded-full overflow-hidden">
                    <div className="bg-violet-500 h-full" style={{ width: `${pct}%` }} />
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
