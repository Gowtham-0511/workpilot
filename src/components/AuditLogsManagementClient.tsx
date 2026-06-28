"use client";

import React, { useState } from "react";
import { Search, Filter, Eye, X, Terminal, Calendar, ShieldCheck } from "lucide-react";

interface AuditLogsManagementClientProps {
  initialLogs: any[];
  users: any[];
}

export default function AuditLogsManagementClient({
  initialLogs,
  users,
}: AuditLogsManagementClientProps) {
  const [logs] = useState(initialLogs);
  const [searchTerm, setSearchTerm] = useState("");
  const [actionFilter, setActionFilter] = useState("ALL");
  const [entityFilter, setEntityFilter] = useState("ALL");
  const [selectedLog, setSelectedLog] = useState<any | null>(null);

  // Map users list to speed up lookup by ID
  const usersMap = users.reduce((acc: any, u) => {
    acc[u.id] = u;
    return acc;
  }, {});

  // Extract unique action & entity keys for filters
  const uniqueActions = Array.from(new Set(logs.map((l) => l.action)));
  const uniqueEntities = Array.from(new Set(logs.map((l) => l.entity)));

  const filteredLogs = logs.filter((log) => {
    const actor = usersMap[log.userId];
    const actorName = actor ? `${actor.firstName} ${actor.lastName} ${actor.displayName}` : "System";
    const matchesSearch =
      actorName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      log.action.toLowerCase().includes(searchTerm.toLowerCase()) ||
      log.entity.toLowerCase().includes(searchTerm.toLowerCase()) ||
      log.entityId.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesAction = actionFilter === "ALL" || log.action === actionFilter;
    const matchesEntity = entityFilter === "ALL" || log.entity === entityFilter;

    return matchesSearch && matchesAction && matchesEntity;
  });

  return (
    <div className="space-y-6">
      {/* Search & Filters */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between bg-slate-900/10 border border-slate-900/60 p-4 rounded-xl backdrop-blur-sm">
        <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
            <input
              type="text"
              placeholder="Search actor, action or target..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full rounded-lg border border-slate-800 bg-slate-950 py-2 pl-10 pr-4 text-sm text-slate-200 placeholder-slate-500 outline-none focus:border-blue-500/80 transition-colors"
            />
          </div>

          <select
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
            className="rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-xs font-medium text-slate-350 outline-none focus:border-blue-500/80"
          >
            <option value="ALL">All Action Types</option>
            {uniqueActions.map((act) => (
              <option key={act} value={act}>
                {act}
              </option>
            ))}
          </select>

          <select
            value={entityFilter}
            onChange={(e) => setEntityFilter(e.target.value)}
            className="rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-xs font-medium text-slate-350 outline-none focus:border-blue-500/80"
          >
            <option value="ALL">All Target Entities</option>
            {uniqueEntities.map((ent) => (
              <option key={ent} value={ent}>
                {ent}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Logs Table */}
      <div className="overflow-x-auto rounded-xl border border-slate-900 bg-slate-950">
        <table className="w-full border-collapse text-left text-sm text-slate-300">
          <thead className="border-b border-slate-900 bg-slate-900/30 text-xs font-semibold uppercase tracking-wider text-slate-400">
            <tr>
              <th className="px-6 py-4">Timestamp</th>
              <th className="px-6 py-4">Actor</th>
              <th className="px-6 py-4">Action</th>
              <th className="px-6 py-4">Target Entity</th>
              <th className="px-6 py-4">IP Address</th>
              <th className="px-6 py-4 text-right">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-900">
            {filteredLogs.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-6 py-10 text-center text-slate-500">
                  No system audit trail logs recorded.
                </td>
              </tr>
            ) : (
              filteredLogs.map((log) => {
                const actor = usersMap[log.userId];
                const actorName = actor ? actor.displayName : "System";
                return (
                  <tr key={log.id} className="hover:bg-slate-900/20 transition-colors">
                    <td className="px-6 py-4 text-xs text-slate-400 font-mono">
                      {new Date(log.createdAt).toLocaleString()}
                    </td>
                    <td className="px-6 py-4">
                      <div className="font-semibold text-white">{actorName}</div>
                      {actor && <div className="text-[10px] text-slate-500">{actor.email}</div>}
                    </td>
                    <td className="px-6 py-4">
                      <span className="inline-flex rounded border border-slate-900 bg-slate-900/10 px-2 py-0.5 text-xs font-mono font-semibold uppercase text-slate-300">
                        {log.action}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <div className="text-slate-200 font-semibold text-xs">{log.entity}</div>
                      <div className="text-[10px] text-slate-500 font-mono truncate max-w-[120px]" title={log.entityId}>
                        ID: {log.entityId}
                      </div>
                    </td>
                    <td className="px-6 py-4 font-mono text-xs text-slate-500">
                      {log.ipAddress || "N/A"}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <button
                        onClick={() => setSelectedLog(log)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-900/40 px-2.5 py-1.5 text-xs font-semibold text-slate-350 hover:bg-slate-850 hover:text-white transition-all cursor-pointer"
                      >
                        <Eye className="h-3.5 w-3.5" /> Inspect
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* INSPECT DETAILS MODAL */}
      {selectedLog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-md animate-fade-in">
          <div className="w-full max-w-2xl rounded-2xl border border-slate-900 bg-slate-950 p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-900 pb-3 mb-5">
              <h3 className="text-md font-bold text-white flex items-center gap-2">
                <Terminal className="h-4.5 w-4.5 text-blue-450" />
                <span>Inspect Audit Record details</span>
              </h3>
              <button onClick={() => setSelectedLog(null)} className="text-slate-400 hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-4 rounded-xl border border-slate-900 bg-slate-900/10 p-4 font-medium text-slate-400">
                <div>
                  <span className="block text-[9px] uppercase tracking-wider text-slate-500 font-bold mb-0.5">Date & Time</span>
                  <span className="text-white">{new Date(selectedLog.createdAt).toLocaleString()}</span>
                </div>
                <div>
                  <span className="block text-[9px] uppercase tracking-wider text-slate-500 font-bold mb-0.5">IP Address</span>
                  <span className="text-white">{selectedLog.ipAddress || "N/A"}</span>
                </div>
                <div>
                  <span className="block text-[9px] uppercase tracking-wider text-slate-500 font-bold mb-0.5">Action Code</span>
                  <span className="text-white font-mono uppercase bg-slate-950 border border-slate-900 px-1.5 py-0.5 rounded inline-block">{selectedLog.action}</span>
                </div>
                <div>
                  <span className="block text-[9px] uppercase tracking-wider text-slate-500 font-bold mb-0.5">Target Entity ID</span>
                  <span className="text-white font-mono break-all">{selectedLog.entityId}</span>
                </div>
              </div>

              {/* JSON Diffs */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <span className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">
                    Old Record State (Before)
                  </span>
                  <pre className="p-3.5 rounded-xl border border-slate-900 bg-slate-950 font-mono text-[10px] text-slate-400 overflow-x-auto max-h-60 overflow-y-auto">
                    {selectedLog.oldValue
                      ? JSON.stringify(selectedLog.oldValue, null, 2)
                      : "NULL / Initial Record Creation"}
                  </pre>
                </div>
                <div>
                  <span className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">
                    New Record State (After)
                  </span>
                  <pre className="p-3.5 rounded-xl border border-slate-900 bg-slate-950 font-mono text-[10px] text-slate-400 overflow-x-auto max-h-60 overflow-y-auto">
                    {selectedLog.newValue
                      ? JSON.stringify(selectedLog.newValue, null, 2)
                      : "NULL / Record Deletion"}
                  </pre>
                </div>
              </div>

              {selectedLog.userAgent && (
                <div>
                  <span className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                    Client Browser User Agent
                  </span>
                  <div className="p-3 rounded-lg border border-slate-900 bg-slate-900/10 font-mono text-[9px] text-slate-450 select-all leading-normal">
                    {selectedLog.userAgent}
                  </div>
                </div>
              )}

              <div className="flex justify-end border-t border-slate-900 pt-3 mt-4">
                <button
                  onClick={() => setSelectedLog(null)}
                  className="rounded-lg border border-slate-800 bg-slate-900 px-4 py-1.5 text-xs font-semibold text-slate-400 hover:text-white"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
