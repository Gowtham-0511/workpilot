"use client";

import React, { useState } from "react";
import { CheckCircle2, XCircle, Search, ClipboardList } from "lucide-react";

interface HistoryClientProps {
  initialLogs: any[];
}

export default function HistoryClient({ initialLogs }: HistoryClientProps) {
  const [logs] = useState(initialLogs);
  const [searchTerm, setSearchTerm] = useState("");

  const filteredLogs = logs.filter(log => {
    const text = `${log.entity} ${log.action} ${log.entityId}`.toLowerCase();
    return text.includes(searchTerm.toLowerCase());
  });

  return (
    <div className="space-y-6">
      {/* Search Input */}
      <div className="flex items-center gap-3 bg-slate-900/30 border border-slate-900 px-4 py-3.5 rounded-2xl backdrop-blur-md">
        <Search className="h-5 w-5 text-slate-500" />
        <input
          type="text"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="Search by log entity or action status..."
          className="flex-1 bg-transparent text-xs text-white placeholder-slate-600 focus:outline-none"
        />
      </div>

      {/* History Grid/List */}
      <div className="space-y-3">
        {filteredLogs.length === 0 ? (
          <div className="rounded-2xl border border-slate-900 bg-slate-900/10 p-12 text-center">
            <ClipboardList className="mx-auto h-12 w-12 text-slate-700" />
            <h3 className="mt-4 text-sm font-bold text-white">No history records</h3>
            <p className="mt-1.5 text-xs text-slate-500">Any processed approval workflows will show up here.</p>
          </div>
        ) : (
          filteredLogs.map((log) => (
            <div 
              key={log.id}
              className="rounded-2xl border border-slate-900 bg-slate-900/20 p-5 flex items-center justify-between gap-4 hover:border-slate-800 transition-all"
            >
              <div>
                <span className="text-[10px] font-semibold text-slate-500 block uppercase tracking-wider">Entity: {log.entity}</span>
                <span className="text-xs text-slate-400 mt-1 block">Reference ID: {log.entityId}</span>
                <p className="text-[10px] text-slate-500 mt-2">
                  Action logged on {new Date(log.createdAt).toLocaleString()}
                </p>
              </div>

              <div className="flex items-center gap-2">
                {log.action === "APPROVE" ? (
                  <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wider bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                    <CheckCircle2 className="h-3 w-3" />
                    Approved
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wider bg-rose-500/10 text-rose-400 border border-rose-500/20">
                    <XCircle className="h-3 w-3" />
                    Rejected
                  </span>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
