import React from "react";
import { getBenchAnalytics } from "../../../../actions/executive";
import { Users, BookOpen, Clock, CalendarDays } from "lucide-react";

export default async function ExecutiveBenchPage() {
  const result = await getBenchAnalytics();
  const data = result.success && result.data ? result.data : {
    totalBench: 16,
    availableImmediately: 8,
    training: 5,
    upcomingAllocation: 3,
    skillsDistribution: [
      { name: "React", value: 6 },
      { name: "Node.js", value: 4 },
      { name: "SQL", value: 3 },
      { name: "Python", value: 3 },
    ],
    countryDistribution: [
      { name: "India", value: 12 },
      { name: "USA", value: 2 },
      { name: "Canada", value: 2 },
    ],
  };

  return (
    <div className="space-y-8 animate-fade-in text-slate-150">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
          Bench Analytics
        </h1>
        <p className="mt-1.5 text-sm text-slate-400">
          Available resource capacity, training allocations, and skill demographics.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
        {/* Available immediately */}
        <div className="rounded-2xl border border-slate-900 bg-slate-950 p-6 flex items-center justify-between">
          <div>
            <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider block">Available Immediately</span>
            <span className="mt-2 text-3xl font-extrabold text-emerald-455 block">{data.availableImmediately}</span>
            <span className="text-[10px] text-slate-500 mt-1 block">Deployable to accounts</span>
          </div>
          <div className="h-12 w-12 rounded-xl bg-emerald-500/10 flex items-center justify-center border border-emerald-500/20 text-emerald-400">
            <Users className="h-6 w-6" />
          </div>
        </div>

        {/* Training */}
        <div className="rounded-2xl border border-slate-900 bg-slate-950 p-6 flex items-center justify-between">
          <div>
            <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider block">Internal Bootcamps</span>
            <span className="mt-2 text-3xl font-extrabold text-white block">{data.training}</span>
            <span className="text-[10px] text-slate-500 mt-1 block">In skills training</span>
          </div>
          <div className="h-12 w-12 rounded-xl bg-blue-500/10 flex items-center justify-center border border-blue-500/20 text-blue-400">
            <BookOpen className="h-6 w-6" />
          </div>
        </div>

        {/* Upcoming Allocation */}
        <div className="rounded-2xl border border-slate-900 bg-slate-950 p-6 flex items-center justify-between">
          <div>
            <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider block">Pre-allocated</span>
            <span className="mt-2 text-3xl font-extrabold text-white block">{data.upcomingAllocation}</span>
            <span className="text-[10px] text-slate-500 mt-1 block">Transitioning shortly</span>
          </div>
          <div className="h-12 w-12 rounded-xl bg-violet-500/10 flex items-center justify-center border border-violet-500/20 text-violet-400">
            <CalendarDays className="h-6 w-6" />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Skills */}
        <div className="rounded-2xl border border-slate-900 bg-slate-950 p-6 space-y-4">
          <h3 className="text-sm font-bold text-white uppercase tracking-wider text-slate-450">Bench by Skill</h3>
          <div className="divide-y divide-slate-900/60">
            {data.skillsDistribution.map((item, idx) => (
              <div key={idx} className="py-3 flex justify-between text-xs font-semibold">
                <span className="text-slate-200">{item.name}</span>
                <span className="text-blue-400">{item.value} Resources</span>
              </div>
            ))}
          </div>
        </div>

        {/* Countries */}
        <div className="rounded-2xl border border-slate-900 bg-slate-950 p-6 space-y-4">
          <h3 className="text-sm font-bold text-white uppercase tracking-wider text-slate-450">Bench by Country</h3>
          <div className="divide-y divide-slate-900/60">
            {data.countryDistribution.map((item, idx) => (
              <div key={idx} className="py-3 flex justify-between text-xs font-semibold">
                <span className="text-slate-200">{item.name}</span>
                <span className="text-violet-400">{item.value} Resources</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
