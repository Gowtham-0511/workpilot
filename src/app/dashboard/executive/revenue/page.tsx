import React from "react";
import { getRevenueBI } from "../../../../actions/executive";
import { DollarSign, Clock, TrendingUp, Percent } from "lucide-react";

export default async function ExecutiveRevenuePage() {
  const result = await getRevenueBI();
  const data = result.success && result.data ? result.data : {
    totalRevenue: 3800000,
    billableHours: 14500,
    nonBillableHours: 1240,
    profitMargin: 32,
  };

  const totalHours = data.billableHours + data.nonBillableHours;
  const billablePercent = totalHours > 0 ? Math.round((data.billableHours / totalHours) * 100) : 92;

  return (
    <div className="space-y-8 animate-fade-in text-slate-150">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
          Revenue Analytics
        </h1>
        <p className="mt-1.5 text-sm text-slate-400">
          Financial performance metrics, margins, and billable hour margins.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
        {/* Revenue */}
        <div className="rounded-2xl border border-slate-900 bg-slate-950 p-6 flex items-center justify-between">
          <div>
            <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider block">Aggregate Revenue</span>
            <span className="mt-2 text-3xl font-extrabold text-emerald-450 block">${data.totalRevenue.toLocaleString()}</span>
          </div>
          <div className="h-12 w-12 rounded-xl bg-emerald-500/10 flex items-center justify-center border border-emerald-500/20 text-emerald-400">
            <DollarSign className="h-6 w-6" />
          </div>
        </div>

        {/* Profit Margin */}
        <div className="rounded-2xl border border-slate-900 bg-slate-950 p-6 flex items-center justify-between">
          <div>
            <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider block">Profit Margin</span>
            <span className="mt-2 text-3xl font-extrabold text-white block">{data.profitMargin}%</span>
          </div>
          <div className="h-12 w-12 rounded-xl bg-blue-500/10 flex items-center justify-center border border-blue-500/20 text-blue-400">
            <Percent className="h-6 w-6" />
          </div>
        </div>

        {/* Billable Hours */}
        <div className="rounded-2xl border border-slate-900 bg-slate-950 p-6 flex items-center justify-between">
          <div>
            <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider block">Billable Hours</span>
            <span className="mt-2 text-3xl font-extrabold text-white block">{data.billableHours.toLocaleString()} hrs</span>
          </div>
          <div className="h-12 w-12 rounded-xl bg-violet-500/10 flex items-center justify-center border border-violet-500/20 text-violet-400">
            <Clock className="h-6 w-6" />
          </div>
        </div>
      </div>

      {/* Billable vs Non-Billable ratio */}
      <div className="rounded-2xl border border-slate-900 bg-slate-950 p-6 space-y-4">
        <h3 className="text-sm font-bold text-white flex items-center gap-2">
          <TrendingUp className="h-4.5 w-4.5 text-blue-400" />
          Billable vs. Non-Billable Hour Ratios
        </h3>

        <div className="space-y-2">
          <div className="flex justify-between text-xs font-semibold">
            <span className="text-slate-400">Billable ({data.billableHours.toLocaleString()} hrs)</span>
            <span className="text-slate-400">Non-Billable ({data.nonBillableHours.toLocaleString()} hrs)</span>
          </div>
          <div className="w-full bg-slate-900 h-3 rounded-full overflow-hidden flex">
            <div className="bg-blue-500 h-full" style={{ width: `${billablePercent}%` }} />
            <div className="bg-slate-700 h-full flex-1" />
          </div>
          <div className="flex justify-between text-[10px] text-slate-500">
            <span>{billablePercent}% Billable ratio</span>
            <span>{100 - billablePercent}% Non-Billable ratio</span>
          </div>
        </div>
      </div>
    </div>
  );
}
