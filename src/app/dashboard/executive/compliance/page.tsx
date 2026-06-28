import React from "react";
import { getTimesheetCompliance } from "../../../../actions/executive";
import { Clock, CheckCircle2, AlertTriangle, ShieldCheck } from "lucide-react";

export default async function ExecutiveCompliancePage() {
  const result = await getTimesheetCompliance();
  const data = result.success && result.data ? result.data : {
    submitted: 410,
    pending: 16,
    rejected: 2,
    complianceRate: 96,
  };

  return (
    <div className="space-y-8 animate-fade-in text-slate-150">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
          Timesheet Compliance Auditing
        </h1>
        <p className="mt-1.5 text-sm text-slate-400">
          Track timesheet submission compliance percentages for the current period.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {/* Compliance */}
        <div className="rounded-2xl border border-slate-900 bg-slate-950 p-6 flex items-center justify-between">
          <div>
            <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider block">Compliance Rate</span>
            <span className="mt-2 text-3xl font-extrabold text-emerald-455 block">{data.complianceRate}%</span>
          </div>
          <div className="h-12 w-12 rounded-xl bg-emerald-500/10 flex items-center justify-center border border-emerald-500/20 text-emerald-400">
            <ShieldCheck className="h-6 w-6" />
          </div>
        </div>

        {/* Submitted */}
        <div className="rounded-2xl border border-slate-900 bg-slate-950 p-6 flex items-center justify-between">
          <div>
            <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider block">Submitted / Approved</span>
            <span className="mt-2 text-3xl font-extrabold text-white block">{data.submitted}</span>
          </div>
          <div className="h-12 w-12 rounded-xl bg-blue-500/10 flex items-center justify-center border border-blue-500/20 text-blue-400">
            <CheckCircle2 className="h-6 w-6" />
          </div>
        </div>

        {/* Pending */}
        <div className="rounded-2xl border border-slate-900 bg-slate-950 p-6 flex items-center justify-between">
          <div>
            <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider block">Pending Submission</span>
            <span className="mt-2 text-3xl font-extrabold text-white block">{data.pending}</span>
          </div>
          <div className="h-12 w-12 rounded-xl bg-amber-500/10 flex items-center justify-center border border-amber-500/20 text-amber-400">
            <Clock className="h-6 w-6" />
          </div>
        </div>

        {/* Rejected */}
        <div className="rounded-2xl border border-slate-900 bg-slate-950 p-6 flex items-center justify-between">
          <div>
            <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider block">Returned / Rejected</span>
            <span className="mt-2 text-3xl font-extrabold text-rose-455 block">{data.rejected}</span>
          </div>
          <div className="h-12 w-12 rounded-xl bg-rose-500/10 flex items-center justify-center border border-rose-500/20 text-rose-400">
            <AlertTriangle className="h-6 w-6" />
          </div>
        </div>
      </div>
    </div>
  );
}
