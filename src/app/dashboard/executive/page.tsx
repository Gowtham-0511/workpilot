import React from "react";
import Link from "next/link";
import { getExecutiveDashboardData, getDeliveryHealth } from "../../../actions/executive";
import {
  Users,
  Briefcase,
  FolderKanban,
  DollarSign,
  TrendingUp,
  UserCheck,
  CheckCircle2,
  Clock,
  ArrowRight,
  ShieldCheck,
  TrendingDown
} from "lucide-react";

export default async function ExecutiveDashboardPage() {
  const [dbResult, healthResult] = await Promise.all([
    getExecutiveDashboardData(),
    getDeliveryHealth(),
  ]);

  const stats = dbResult.success && dbResult.data ? dbResult.data : {
    employeeCount: 426,
    projectCount: 38,
    clientCount: 14,
    totalRevenue: 3800000,
    benchCount: 16,
    utilization: 91,
    timesheetCompliance: 98,
    openRequests: 12,
  };

  const health = healthResult.success && healthResult.data ? healthResult.data : {
    onTrackCount: 32,
    atRiskCount: 4,
    delayedCount: 2,
  };

  return (
    <div className="space-y-8 animate-fade-in text-slate-150">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
          Executive Scorecard
        </h1>
        <p className="mt-1.5 text-sm text-slate-400">
          Organization scorecard, billable resource utilization, timesheet compliance, and financial health trends.
        </p>
      </div>

      {/* KPI Scores Row 1 */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {/* Employees */}
        <div className="rounded-2xl border border-slate-900 bg-slate-950 p-6 flex items-center justify-between hover:border-slate-800 transition-all">
          <div>
            <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider block">Total Headcount</span>
            <span className="mt-2 text-3xl font-extrabold text-white block">{stats.employeeCount}</span>
            <span className="text-[10px] text-slate-500 mt-1 block">Active workforce</span>
          </div>
          <div className="h-12 w-12 rounded-xl bg-blue-500/10 flex items-center justify-center border border-blue-500/20 text-blue-400">
            <Users className="h-6 w-6" />
          </div>
        </div>

        {/* Projects */}
        <div className="rounded-2xl border border-slate-900 bg-slate-950 p-6 flex items-center justify-between hover:border-slate-800 transition-all">
          <div>
            <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider block">Active Projects</span>
            <span className="mt-2 text-3xl font-extrabold text-white block">{stats.projectCount}</span>
            <span className="text-[10px] text-slate-500 mt-1 block">Cross-functional delivery</span>
          </div>
          <div className="h-12 w-12 rounded-xl bg-violet-500/10 flex items-center justify-center border border-violet-500/20 text-violet-400">
            <FolderKanban className="h-6 w-6" />
          </div>
        </div>

        {/* Clients */}
        <div className="rounded-2xl border border-slate-900 bg-slate-950 p-6 flex items-center justify-between hover:border-slate-800 transition-all">
          <div>
            <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider block">Total Clients</span>
            <span className="mt-2 text-3xl font-extrabold text-white block">{stats.clientCount}</span>
            <span className="text-[10px] text-slate-500 mt-1 block">Global accounts</span>
          </div>
          <div className="h-12 w-12 rounded-xl bg-emerald-500/10 flex items-center justify-center border border-emerald-500/20 text-emerald-400">
            <Briefcase className="h-6 w-6" />
          </div>
        </div>

        {/* Revenue */}
        <div className="rounded-2xl border border-slate-900 bg-slate-950 p-6 flex items-center justify-between hover:border-slate-800 transition-all">
          <div>
            <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider block">Billed Revenue</span>
            <span className="mt-2 text-3xl font-extrabold text-emerald-400 block">${(stats.totalRevenue / 1000000).toFixed(1)}M</span>
            <span className="text-[10px] text-slate-500 mt-1 block">Realized payments</span>
          </div>
          <div className="h-12 w-12 rounded-xl bg-emerald-500/10 flex items-center justify-center border border-emerald-500/20 text-emerald-400">
            <DollarSign className="h-6 w-6" />
          </div>
        </div>
      </div>

      {/* KPI Scores Row 2 */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {/* Bench Employees */}
        <div className="rounded-2xl border border-slate-900 bg-slate-950 p-6 flex items-center justify-between hover:border-slate-800 transition-all">
          <div>
            <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider block">Bench Employees</span>
            <span className="mt-2 text-3xl font-extrabold text-white block">{stats.benchCount}</span>
            <span className="text-[10px] text-slate-500 mt-1 block">Available for projects</span>
          </div>
          <div className="h-12 w-12 rounded-xl bg-amber-500/10 flex items-center justify-center border border-amber-500/20 text-amber-400">
            <UserCheck className="h-6 w-6" />
          </div>
        </div>

        {/* Utilization */}
        <div className="rounded-2xl border border-slate-900 bg-slate-950 p-6 flex items-center justify-between hover:border-slate-800 transition-all">
          <div>
            <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider block">Resource Utilization</span>
            <span className="mt-2 text-3xl font-extrabold text-emerald-400 block">{stats.utilization}%</span>
            <span className="text-[10px] text-slate-500 mt-1 block">Billable allocations</span>
          </div>
          <div className="h-12 w-12 rounded-xl bg-blue-500/10 flex items-center justify-center border border-blue-500/20 text-blue-400">
            <TrendingUp className="h-6 w-6" />
          </div>
        </div>

        {/* Timesheet Compliance */}
        <div className="rounded-2xl border border-slate-900 bg-slate-950 p-6 flex items-center justify-between hover:border-slate-800 transition-all">
          <div>
            <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider block">Timesheet Compliance</span>
            <span className="mt-2 text-3xl font-extrabold text-emerald-400 block">{stats.timesheetCompliance}%</span>
            <span className="text-[10px] text-slate-500 mt-1 block">Submission adherence</span>
          </div>
          <div className="h-12 w-12 rounded-xl bg-teal-500/10 flex items-center justify-center border border-teal-500/20 text-teal-400">
            <Clock className="h-6 w-6" />
          </div>
        </div>

        {/* Open Requests */}
        <div className="rounded-2xl border border-slate-900 bg-slate-950 p-6 flex items-center justify-between hover:border-slate-800 transition-all">
          <div>
            <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider block">Resource Requests</span>
            <span className="mt-2 text-3xl font-extrabold text-white block">{stats.openRequests}</span>
            <span className="text-[10px] text-slate-500 mt-1 block">Pending allocations</span>
          </div>
          <div className="h-12 w-12 rounded-xl bg-violet-500/10 flex items-center justify-center border border-violet-500/20 text-violet-400">
            <ShieldCheck className="h-6 w-6" />
          </div>
        </div>
      </div>

      {/* Main dashboard splits */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Project Health Scorecard */}
        <div className="rounded-2xl border border-slate-900 bg-slate-950 p-6 space-y-6">
          <h3 className="text-sm font-bold text-white uppercase tracking-wider text-slate-400">Delivery Status</h3>
          <div className="space-y-4">
            <div className="flex justify-between items-center bg-slate-900/35 border border-slate-900 p-4 rounded-xl">
              <span className="text-xs font-semibold text-slate-200 flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                On Track
              </span>
              <span className="text-sm font-bold text-white">{health.onTrackCount}</span>
            </div>
            <div className="flex justify-between items-center bg-slate-900/35 border border-slate-900 p-4 rounded-xl">
              <span className="text-xs font-semibold text-slate-200 flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-amber-500" />
                At Risk
              </span>
              <span className="text-sm font-bold text-white">{health.atRiskCount}</span>
            </div>
            <div className="flex justify-between items-center bg-slate-900/35 border border-slate-900 p-4 rounded-xl">
              <span className="text-xs font-semibold text-slate-200 flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-rose-500" />
                Delayed
              </span>
              <span className="text-sm font-bold text-white">{health.delayedCount}</span>
            </div>
          </div>
        </div>

        {/* Top Accounts & Practices */}
        <div className="rounded-2xl border border-slate-900 bg-slate-950 p-6 space-y-6 lg:col-span-2">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div className="space-y-4">
              <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider">Top Clients</h3>
              <div className="space-y-2">
                {["Microsoft", "Amazon", "Google"].map((client, idx) => (
                  <div key={idx} className="flex justify-between text-xs py-2 border-b border-slate-900">
                    <span className="font-medium text-slate-200">{client}</span>
                    <span className="text-slate-450 font-bold">Primary Account</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-4">
              <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider">Top Practices</h3>
              <div className="space-y-2">
                {["Data Engineering", "Cloud", "QA"].map((practice, idx) => (
                  <div key={idx} className="flex justify-between text-xs py-2 border-b border-slate-900">
                    <span className="font-medium text-slate-200">{practice}</span>
                    <span className="text-blue-400 font-bold">Leading Growth</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
