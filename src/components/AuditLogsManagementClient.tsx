"use client";

import React, { useState, useMemo } from "react";
import {
  Search,
  Filter,
  Eye,
  X,
  Terminal,
  Calendar,
  ShieldCheck,
  ArrowUpDown,
  Download,
  Copy,
  Check,
  Clock,
  User as UserIcon,
  Laptop,
  Database,
  Layers,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  RefreshCw,
  ArrowRight,
  FileCode,
  FileSpreadsheet,
  Globe,
  SlidersHorizontal,
  Code,
  Table,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface AuditLogRecord {
  id: string;
  userId: string;
  entity: string;
  entityId: string;
  action: string;
  oldValue: any;
  newValue: any;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: string;
}

interface UserOption {
  id: string;
  displayName: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  employeeCode?: string;
}

interface AuditLogsManagementClientProps {
  initialLogs: AuditLogRecord[];
  users: UserOption[];
  totalCount: number;
}

const ITEMS_PER_PAGE = 20;

function formatHumanAction(action: string) {
  return action
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function formatRelativeTime(dateStr: string) {
  const date = new Date(dateStr);
  const now = new Date();
  const diffInSec = Math.floor((now.getTime() - date.getTime()) / 1000);

  if (diffInSec < 60) return "just now";
  const diffInMin = Math.floor(diffInSec / 60);
  if (diffInMin < 60) return `${diffInMin}m ago`;
  const diffInHours = Math.floor(diffInMin / 60);
  if (diffInHours < 24) return `${diffInHours}h ago`;
  const diffInDays = Math.floor(diffInHours / 24);
  if (diffInDays < 7) return `${diffInDays}d ago`;

  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: date.getFullYear() !== now.getFullYear() ? "numeric" : undefined,
  });
}

function getActionStyle(action: string) {
  const upper = action.toUpperCase();
  if (upper.includes("CREATE") || upper.includes("INSERT") || upper.includes("ADD")) {
    return {
      badge: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
      dot: "bg-emerald-500",
      type: "Create",
    };
  }
  if (upper.includes("DELETE") || upper.includes("REMOVE") || upper.includes("DROP")) {
    return {
      badge: "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20",
      dot: "bg-rose-500",
      type: "Delete",
    };
  }
  if (upper.includes("UPDATE") || upper.includes("EDIT") || upper.includes("MODIFY") || upper.includes("CHANGE")) {
    return {
      badge: "bg-sky-500/10 text-sky-600 dark:text-sky-400 border-sky-500/20",
      dot: "bg-sky-500",
      type: "Update",
    };
  }
  if (upper.includes("AI") || upper.includes("SUGGEST") || upper.includes("AUTO")) {
    return {
      badge: "bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20",
      dot: "bg-purple-500",
      type: "AI Activity",
    };
  }
  if (upper.includes("AUTH") || upper.includes("LOGIN") || upper.includes("LOGOUT") || upper.includes("SECURITY")) {
    return {
      badge: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20",
      dot: "bg-amber-500",
      type: "Security",
    };
  }
  return {
    badge: "bg-secondary text-secondary-foreground border-border",
    dot: "bg-muted-foreground",
    type: "Activity",
  };
}

function parseBrowser(userAgent: string | null) {
  if (!userAgent) return { browser: "Unknown Client", os: "System" };
  let browser = "Web Browser";
  let os = "Desktop";

  if (userAgent.includes("Edg/")) browser = "Microsoft Edge";
  else if (userAgent.includes("Chrome/")) browser = "Google Chrome";
  else if (userAgent.includes("Safari/")) browser = "Apple Safari";
  else if (userAgent.includes("Firefox/")) browser = "Mozilla Firefox";

  if (userAgent.includes("Windows")) os = "Windows";
  else if (userAgent.includes("Macintosh") || userAgent.includes("Mac OS")) os = "macOS";
  else if (userAgent.includes("Linux")) os = "Linux";
  else if (userAgent.includes("Android")) os = "Android";
  else if (userAgent.includes("iPhone") || userAgent.includes("iPad")) os = "iOS";

  return { browser, os };
}

/** Human friendly property value formatter */
function renderValue(val: any): React.ReactNode {
  if (val === null || val === undefined) {
    return <span className="italic text-muted-foreground/60">None / Unset</span>;
  }
  if (typeof val === "boolean") {
    return (
      <span
        className={cn(
          "inline-flex items-center rounded-md px-1.5 py-0.5 text-xs font-semibold font-clock",
          val ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400" : "bg-rose-500/10 text-rose-600 dark:text-rose-400"
        )}
      >
        {val ? "True" : "False"}
      </span>
    );
  }
  if (typeof val === "number") {
    return <span className="font-semibold text-foreground tabular-nums">{val}</span>;
  }
  if (typeof val === "string") {
    return <span className="text-foreground">{val}</span>;
  }
  if (Array.isArray(val)) {
    if (val.length === 0) return <span className="text-muted-foreground">[Empty list]</span>;
    return (
      <span className="text-foreground">
        [{val.map((item) => (typeof item === "object" ? JSON.stringify(item) : String(item))).join(", ")}]
      </span>
    );
  }
  return <span className="font-mono text-xs">{JSON.stringify(val)}</span>;
}

/** Extract list of key diffs */
function computePropertyChanges(oldVal: any, newVal: any) {
  const oldObj = (typeof oldVal === "object" && oldVal !== null) ? oldVal : {};
  const newObj = (typeof newVal === "object" && newVal !== null) ? newVal : {};
  const allKeys = Array.from(new Set([...Object.keys(oldObj), ...Object.keys(newObj)]));

  return allKeys.map((key) => {
    const hasOld = key in oldObj;
    const hasNew = key in newObj;
    const prev = oldObj[key];
    const curr = newObj[key];

    const isAdded = !hasOld && hasNew;
    const isRemoved = hasOld && !hasNew;
    const isChanged = hasOld && hasNew && JSON.stringify(prev) !== JSON.stringify(curr);

    return {
      key,
      prev: hasOld ? prev : null,
      curr: hasNew ? curr : null,
      isAdded,
      isRemoved,
      isChanged,
    };
  });
}

export default function AuditLogsManagementClient({
  initialLogs,
  users,
  totalCount,
}: AuditLogsManagementClientProps) {
  const [logs] = useState<AuditLogRecord[]>(initialLogs);
  const [searchTerm, setSearchTerm] = useState("");
  const [actionCategory, setActionCategory] = useState<string>("ALL");
  const [selectedEntity, setSelectedEntity] = useState<string>("ALL");
  const [selectedActor, setSelectedActor] = useState<string>("ALL");
  const [selectedLog, setSelectedLog] = useState<AuditLogRecord | null>(null);
  const [viewMode, setViewMode] = useState<"visual" | "json">("visual");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);

  // Fast user lookup map
  const usersMap = useMemo(() => {
    return users.reduce<Record<string, UserOption>>((acc, u) => {
      acc[u.id] = u;
      return acc;
    }, {});
  }, [users]);

  // Extract unique actions and entities
  const uniqueEntities = useMemo(() => {
    return Array.from(new Set(logs.map((l) => l.entity))).filter(Boolean).sort();
  }, [logs]);

  // Filtering
  const filteredLogs = useMemo(() => {
    return logs.filter((log) => {
      const actor = usersMap[log.userId];
      const actorName = actor?.displayName || "System";
      const actorEmail = actor?.email || "";
      const actorCode = actor?.employeeCode || "";

      // Text search
      const term = searchTerm.trim().toLowerCase();
      const matchesSearch =
        !term ||
        actorName.toLowerCase().includes(term) ||
        actorEmail.toLowerCase().includes(term) ||
        actorCode.toLowerCase().includes(term) ||
        log.action.toLowerCase().includes(term) ||
        log.entity.toLowerCase().includes(term) ||
        log.entityId.toLowerCase().includes(term) ||
        (log.ipAddress && log.ipAddress.toLowerCase().includes(term));

      // Category filters
      let matchesCategory = true;
      const upperAction = log.action.toUpperCase();
      if (actionCategory === "CREATE") {
        matchesCategory =
          upperAction.includes("CREATE") ||
          upperAction.includes("INSERT") ||
          upperAction.includes("ADD");
      } else if (actionCategory === "UPDATE") {
        matchesCategory =
          upperAction.includes("UPDATE") ||
          upperAction.includes("EDIT") ||
          upperAction.includes("MODIFY") ||
          upperAction.includes("CHANGE");
      } else if (actionCategory === "DELETE") {
        matchesCategory =
          upperAction.includes("DELETE") || upperAction.includes("REMOVE");
      } else if (actionCategory === "AI") {
        matchesCategory =
          upperAction.includes("AI") ||
          upperAction.includes("SUGGEST") ||
          upperAction.includes("AUTO");
      } else if (actionCategory === "AUTH") {
        matchesCategory =
          upperAction.includes("AUTH") ||
          upperAction.includes("LOGIN") ||
          upperAction.includes("LOGOUT") ||
          upperAction.includes("SECURITY");
      }

      // Entity & Actor filters
      const matchesEntity =
        selectedEntity === "ALL" || log.entity === selectedEntity;
      const matchesActor =
        selectedActor === "ALL" || log.userId === selectedActor;

      return matchesSearch && matchesCategory && matchesEntity && matchesActor;
    });
  }, [logs, searchTerm, actionCategory, selectedEntity, selectedActor, usersMap]);

  // Pagination calculation
  const totalPages = Math.ceil(filteredLogs.length / ITEMS_PER_PAGE) || 1;
  const paginatedLogs = useMemo(() => {
    const start = (currentPage - 1) * ITEMS_PER_PAGE;
    return filteredLogs.slice(start, start + ITEMS_PER_PAGE);
  }, [filteredLogs, currentPage]);

  const handleCopyText = (text: string, key: string) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const handleExportCsv = () => {
    if (filteredLogs.length === 0) return;
    const headers = ["Timestamp", "Actor", "Action", "Entity", "EntityID", "IPAddress"];
    const rows = filteredLogs.map((l) => {
      const actor = usersMap[l.userId]?.displayName || "System";
      return [
        `"${new Date(l.createdAt).toISOString()}"`,
        `"${actor}"`,
        `"${l.action}"`,
        `"${l.entity}"`,
        `"${l.entityId}"`,
        `"${l.ipAddress || ""}"`,
      ];
    });

    const csvContent = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `audit-logs-${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const hasActiveFilters =
    searchTerm !== "" ||
    actionCategory !== "ALL" ||
    selectedEntity !== "ALL" ||
    selectedActor !== "ALL";

  const clearAllFilters = () => {
    setSearchTerm("");
    setActionCategory("ALL");
    setSelectedEntity("ALL");
    setSelectedActor("ALL");
    setCurrentPage(1);
  };

  // Precompute inspect variables
  const inspectedActor = selectedLog ? usersMap[selectedLog.userId] : null;
  const inspectedClient = selectedLog ? parseBrowser(selectedLog.userAgent) : null;
  const inspectedStyle = selectedLog ? getActionStyle(selectedLog.action) : null;
  const propertyChanges = useMemo(() => {
    if (!selectedLog) return [];
    return computePropertyChanges(selectedLog.oldValue, selectedLog.newValue);
  }, [selectedLog]);

  return (
    <div className="space-y-4">
      {/* Control Bar: Search, Category Pills & Quick Actions */}
      <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          {/* Search Input */}
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search by actor, action, target entity, or IP..."
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full rounded-lg border border-border bg-background py-2 pl-9 pr-8 text-sm text-foreground placeholder:text-muted-foreground outline-none transition-colors focus:border-primary focus:ring-1 focus:ring-primary"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => {
                  setSearchTerm("");
                  setCurrentPage(1);
                }}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                <X className="size-4" />
              </button>
            )}
          </div>

          {/* Filter dropdowns & export */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Entity Select */}
            <select
              value={selectedEntity}
              onChange={(e) => {
                setSelectedEntity(e.target.value);
                setCurrentPage(1);
              }}
              className="h-9 rounded-lg border border-border bg-background px-3 text-xs font-medium text-foreground outline-none transition-colors focus:border-primary"
            >
              <option value="ALL">All Entities ({uniqueEntities.length})</option>
              {uniqueEntities.map((ent) => (
                <option key={ent} value={ent}>
                  {ent}
                </option>
              ))}
            </select>

            {/* Actor Select */}
            <select
              value={selectedActor}
              onChange={(e) => {
                setSelectedActor(e.target.value);
                setCurrentPage(1);
              }}
              className="h-9 max-w-[160px] truncate rounded-lg border border-border bg-background px-3 text-xs font-medium text-foreground outline-none transition-colors focus:border-primary"
            >
              <option value="ALL">All Actors</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.displayName}
                </option>
              ))}
            </select>

            {/* Export CSV button */}
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={filteredLogs.length === 0}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-muted/40 px-3 text-xs font-medium text-foreground transition-colors hover:bg-accent hover:text-accent-foreground disabled:opacity-50"
              title="Export filtered records as CSV"
            >
              <Download className="size-3.5" />
              Export
            </button>
          </div>
        </div>

        {/* Category Pills Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 font-clock text-[0.62rem] uppercase tracking-[0.18em] text-muted-foreground">
              Action:
            </span>
            {[
              { id: "ALL", label: "All Events" },
              { id: "CREATE", label: "Creates" },
              { id: "UPDATE", label: "Updates" },
              { id: "DELETE", label: "Deletions" },
              { id: "AI", label: "AI Suggestions" },
              { id: "AUTH", label: "Auth & Security" },
            ].map((cat) => {
              const active = actionCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setActionCategory(cat.id);
                    setCurrentPage(1);
                  }}
                  className={cn(
                    "rounded-md px-2.5 py-1 font-clock text-[0.68rem] font-medium tracking-wider uppercase transition-colors",
                    active
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "bg-muted/50 text-muted-foreground hover:bg-muted hover:text-foreground"
                  )}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-3">
            <span className="font-clock text-[0.68rem] tabular-nums text-muted-foreground">
              Showing <strong className="text-foreground">{filteredLogs.length}</strong> of {totalCount} records
            </span>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearAllFilters}
                className="font-clock text-[0.65rem] uppercase tracking-wider text-primary hover:underline"
              >
                Reset filters
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Logs Table */}
      <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead className="border-b border-border bg-muted/40 font-clock text-[0.65rem] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
              <tr>
                <th className="px-5 py-3.5">Timestamp</th>
                <th className="px-5 py-3.5">Actor</th>
                <th className="px-5 py-3.5">Action</th>
                <th className="px-5 py-3.5">Target Entity</th>
                <th className="px-5 py-3.5">IP Address</th>
                <th className="px-5 py-3.5 text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {paginatedLogs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-16 text-center">
                    <div className="mx-auto flex max-w-sm flex-col items-center justify-center">
                      <div className="flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground ring-1 ring-border">
                        <Terminal className="size-5" />
                      </div>
                      <h4 className="mt-3 font-display text-base font-semibold text-foreground">
                        No audit records found
                      </h4>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {hasActiveFilters
                          ? "No records match your active search and filter constraints."
                          : "No administrative transactions or mutation logs have been recorded yet."}
                      </p>
                      {hasActiveFilters && (
                        <button
                          type="button"
                          onClick={clearAllFilters}
                          className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground hover:bg-accent"
                        >
                          <RefreshCw className="size-3" />
                          Clear all filters
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                paginatedLogs.map((log) => {
                  const actor = usersMap[log.userId];
                  const actorName = actor ? actor.displayName : "System Service";
                  const style = getActionStyle(log.action);
                  const dateObj = new Date(log.createdAt);

                  return (
                    <tr
                      key={log.id}
                      className="group transition-colors hover:bg-accent/40"
                    >
                      {/* Timestamp */}
                      <td className="whitespace-nowrap px-5 py-3.5 font-clock text-xs">
                        <div className="flex flex-col">
                          <span className="font-medium text-foreground tabular-nums">
                            {formatRelativeTime(log.createdAt)}
                          </span>
                          <span
                            className="text-[0.68rem] text-muted-foreground/80 tabular-nums"
                            title={dateObj.toISOString()}
                          >
                            {dateObj.toLocaleDateString("en-US", {
                              month: "short",
                              day: "2-digit",
                            })}{" "}
                            ·{" "}
                            {dateObj.toLocaleTimeString("en-US", {
                              hour: "2-digit",
                              minute: "2-digit",
                              second: "2-digit",
                              hour12: false,
                            })}
                          </span>
                        </div>
                      </td>

                      {/* Actor */}
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-2.5">
                          <div className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/10 font-clock text-[0.65rem] font-semibold text-primary ring-1 ring-primary/20">
                            {actor
                              ? (actor.firstName?.[0] || actor.displayName[0] || "U").toUpperCase()
                              : "S"}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-medium text-foreground">
                              {actorName}
                            </p>
                            <p className="truncate font-clock text-[0.65rem] text-muted-foreground">
                              {actor?.email || (actor?.employeeCode ? `#${actor.employeeCode}` : "Automated process")}
                            </p>
                          </div>
                        </div>
                      </td>

                      {/* Action */}
                      <td className="px-5 py-3.5">
                        <span
                          className={cn(
                            "inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium",
                            style.badge
                          )}
                        >
                          <span className={cn("size-1.5 rounded-full", style.dot)} />
                          {formatHumanAction(log.action)}
                        </span>
                      </td>

                      {/* Target Entity */}
                      <td className="px-5 py-3.5">
                        <div className="flex flex-col">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-medium text-foreground">
                              {log.entity}
                            </span>
                          </div>
                          <span
                            className="font-clock text-[0.65rem] text-muted-foreground truncate max-w-[150px]"
                            title={log.entityId}
                          >
                            id: {log.entityId}
                          </span>
                        </div>
                      </td>

                      {/* IP Address */}
                      <td className="px-5 py-3.5 font-clock text-xs text-muted-foreground tabular-nums">
                        {log.ipAddress || "—"}
                      </td>

                      {/* Details / Action */}
                      <td className="px-5 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedLog(log);
                            setViewMode("visual");
                          }}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground shadow-sm transition-all hover:border-primary/40 hover:bg-accent"
                        >
                          <Eye className="size-3.5 text-primary" />
                          View Details
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-border bg-muted/20 px-5 py-3 font-clock text-xs">
            <span className="text-muted-foreground">
              Page <strong className="text-foreground">{currentPage}</strong> of {totalPages}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
                disabled={currentPage === 1}
                className="inline-flex size-8 items-center justify-center rounded-lg border border-border bg-card text-foreground transition-colors hover:bg-accent disabled:opacity-40"
                aria-label="Previous page"
              >
                <ChevronLeft className="size-4" />
              </button>
              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))}
                disabled={currentPage === totalPages}
                className="inline-flex size-8 items-center justify-center rounded-lg border border-border bg-card text-foreground transition-colors hover:bg-accent disabled:opacity-40"
                aria-label="Next page"
              >
                <ChevronRight className="size-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* USER-FRIENDLY INSPECTOR MODAL */}
      {selectedLog && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 p-4 backdrop-blur-sm animate-in fade-in duration-150"
          onClick={() => setSelectedLog(null)}
        >
          <div
            className="w-full max-w-2xl rounded-2xl border border-border bg-card p-6 shadow-2xl max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-start justify-between border-b border-border pb-4">
              <div className="flex items-center gap-3">
                <div className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/20">
                  <ShieldCheck className="size-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-display text-lg font-semibold text-foreground">
                      {formatHumanAction(selectedLog.action)}
                    </h3>
                    <span
                      className={cn(
                        "inline-flex items-center rounded-md border px-2 py-0.5 font-clock text-[0.68rem] font-semibold uppercase",
                        inspectedStyle?.badge
                      )}
                    >
                      {inspectedStyle?.type}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Performed on target entity <strong className="text-foreground">{selectedLog.entity}</strong>
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSelectedLog(null)}
                aria-label="Close inspector"
                className="rounded-lg p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
              >
                <X className="size-5" />
              </button>
            </div>

            <div className="mt-5 space-y-5">
              {/* Context Summary Cards */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {/* Actor Info */}
                <div className="flex items-center gap-3 rounded-xl border border-border bg-muted/20 p-3.5">
                  <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10 font-semibold text-primary text-xs ring-1 ring-primary/20">
                    {inspectedActor
                      ? (inspectedActor.firstName?.[0] || inspectedActor.displayName[0] || "U").toUpperCase()
                      : "S"}
                  </div>
                  <div className="min-w-0 flex-1">
                    <span className="block font-clock text-[0.6rem] uppercase tracking-[0.14em] text-muted-foreground">
                      Performed By
                    </span>
                    <p className="truncate text-xs font-semibold text-foreground">
                      {inspectedActor?.displayName || "Automated System"}
                    </p>
                    <p className="truncate text-[0.68rem] text-muted-foreground">
                      {inspectedActor?.email || "internal task"}
                    </p>
                  </div>
                </div>

                {/* Timing & IP Info */}
                <div className="flex items-center gap-3 rounded-xl border border-border bg-muted/20 p-3.5">
                  <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground ring-1 ring-border">
                    <Clock className="size-4.5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <span className="block font-clock text-[0.6rem] uppercase tracking-[0.14em] text-muted-foreground">
                      Event Time
                    </span>
                    <p className="text-xs font-semibold text-foreground tabular-nums">
                      {new Date(selectedLog.createdAt).toLocaleString()}
                    </p>
                    <p className="text-[0.68rem] text-muted-foreground font-clock">
                      IP: {selectedLog.ipAddress || "Internal network"}
                    </p>
                  </div>
                </div>
              </div>

              {/* Changes Section with View Mode Tabs */}
              <div className="rounded-xl border border-border bg-card overflow-hidden">
                <div className="flex items-center justify-between border-b border-border bg-muted/30 px-4 py-2.5">
                  <div className="flex items-center gap-2">
                    <SlidersHorizontal className="size-3.5 text-muted-foreground" />
                    <span className="font-display text-xs font-semibold text-foreground">
                      Recorded Data Changes
                    </span>
                  </div>

                  {/* Mode switch */}
                  <div className="flex items-center rounded-lg border border-border bg-background p-0.5">
                    <button
                      type="button"
                      onClick={() => setViewMode("visual")}
                      className={cn(
                        "inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                        viewMode === "visual"
                          ? "bg-muted text-foreground shadow-sm font-semibold"
                          : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      <Table className="size-3" />
                      Visual Summary
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode("json")}
                      className={cn(
                        "inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                        viewMode === "json"
                          ? "bg-muted text-foreground shadow-sm font-semibold"
                          : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      <Code className="size-3" />
                      Raw JSON
                    </button>
                  </div>
                </div>

                {/* Content Area */}
                {viewMode === "visual" ? (
                  <div className="p-4">
                    {propertyChanges.length === 0 ? (
                      <div className="py-6 text-center text-xs text-muted-foreground">
                        No modified field values recorded for this transaction.
                      </div>
                    ) : (
                      <div className="divide-y divide-border rounded-lg border border-border overflow-hidden">
                        <div className="grid grid-cols-12 bg-muted/40 px-3.5 py-2 font-clock text-[0.62rem] font-semibold uppercase tracking-wider text-muted-foreground">
                          <div className="col-span-4">Property</div>
                          <div className="col-span-4">Previous Value</div>
                          <div className="col-span-4">New Value</div>
                        </div>

                        {propertyChanges.map((change) => (
                          <div
                            key={change.key}
                            className="grid grid-cols-12 items-center px-3.5 py-2.5 text-xs hover:bg-muted/20 transition-colors"
                          >
                            <div className="col-span-4 font-medium text-foreground">
                              <span className="font-mono text-xs">{change.key}</span>
                            </div>

                            <div className="col-span-4 text-muted-foreground pr-2 truncate">
                              {renderValue(change.prev)}
                            </div>

                            <div className="col-span-4 flex items-center gap-1.5 font-medium">
                              <ArrowRight className="size-3 text-muted-foreground shrink-0" />
                              <div className="truncate">{renderValue(change.curr)}</div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-clock text-[0.62rem] uppercase tracking-wider text-muted-foreground">
                        Payload Diffs
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          handleCopyText(
                            JSON.stringify(
                              {
                                previous: selectedLog.oldValue,
                                current: selectedLog.newValue,
                              },
                              null,
                              2
                            ),
                            "full-json"
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-2 py-1 text-xs text-muted-foreground hover:text-foreground"
                      >
                        {copiedKey === "full-json" ? (
                          <>
                            <Check className="size-3 text-emerald-500" /> Copied JSON
                          </>
                        ) : (
                          <>
                            <Copy className="size-3" /> Copy Payload
                          </>
                        )}
                      </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 font-clock text-[0.72rem]">
                      <div className="rounded-lg border border-border bg-background p-3">
                        <span className="block text-[0.62rem] uppercase text-muted-foreground mb-1.5 font-semibold">
                          Previous State
                        </span>
                        <pre className="max-h-48 overflow-auto text-muted-foreground leading-relaxed">
                          {selectedLog.oldValue
                            ? JSON.stringify(selectedLog.oldValue, null, 2)
                            : "// NULL / Initial Record"}
                        </pre>
                      </div>

                      <div className="rounded-lg border border-border bg-background p-3">
                        <span className="block text-[0.62rem] uppercase text-foreground mb-1.5 font-semibold">
                          New State
                        </span>
                        <pre className="max-h-48 overflow-auto text-foreground leading-relaxed">
                          {selectedLog.newValue
                            ? JSON.stringify(selectedLog.newValue, null, 2)
                            : "// NULL / Record Deletion"}
                        </pre>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Technical / Identifiers Footer */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-muted/20 px-3.5 py-2.5 text-xs text-muted-foreground">
                <div className="flex items-center gap-2 font-clock text-[0.68rem]">
                  <span>Target ID:</span>
                  <code className="rounded bg-muted px-1.5 py-0.5 text-foreground">
                    {selectedLog.entityId}
                  </code>
                </div>

                <div className="flex items-center gap-2 font-clock text-[0.68rem]">
                  {inspectedClient && (
                    <span>
                      {inspectedClient.browser} ({inspectedClient.os})
                    </span>
                  )}
                </div>
              </div>

              {/* Actions */}
              <div className="flex items-center justify-end border-t border-border pt-4">
                <button
                  type="button"
                  onClick={() => setSelectedLog(null)}
                  className="rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90"
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
