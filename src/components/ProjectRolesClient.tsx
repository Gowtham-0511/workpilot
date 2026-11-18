"use client";

import React, { useState, useTransition, useMemo } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Briefcase,
  Users,
  Coins,
  CheckCircle2,
  Search,
  Download,
  LayoutGrid,
  Table as TableIcon,
  X,
  AlertCircle,
  Plus,
  Edit2,
  Power,
  ShieldCheck,
  Loader2,
  Sparkles,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import {
  projectRoleSchema,
  type ProjectRoleInput,
  type EnrichedProjectRole,
} from "@/lib/project-roles/rules";
import { upsertProjectRole } from "@/actions/admin";

interface ProjectRolesClientProps {
  roles: EnrichedProjectRole[];
}

/** Quick suggestion pills for rapid role definition */
const ROLE_SUGGESTIONS = [
  "Solutions Architect",
  "Technical Lead",
  "Senior Fullstack Engineer",
  "Product Owner",
  "Scrum Master",
  "DevOps Engineer",
  "QA Automation Lead",
  "Data Engineer",
];

/** RFC 4180 CSV cell formatter with formula injection defense */
function csvCell(val: unknown): string {
  if (val === null || val === undefined) return '""';
  let str = String(val);
  if (/^[=\+\-\@\t\r]/.test(str)) {
    str = "'" + str;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

export default function ProjectRolesClient({ roles: initialRoles }: ProjectRolesClientProps) {
  const router = useRouter();
  const [roles, setRoles] = useState<EnrichedProjectRole[]>(initialRoles);
  const [isPending, startTransition] = useTransition();

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "INACTIVE">("ALL");
  const [viewMode, setViewMode] = useState<"table" | "cards">("table");

  // Notifications
  const [successMsg, setSuccessMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  // Modal Control
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRoleId, setEditingRoleId] = useState<string | null>(null);

  // Confirmation Modal for Deactivation/Activation
  const [confirmTarget, setConfirmTarget] = useState<EnrichedProjectRole | null>(null);

  // React Hook Form for Project Role
  const form = useForm<ProjectRoleInput>({
    resolver: zodResolver(projectRoleSchema),
    defaultValues: {
      name: "",
      description: "",
      isActive: true,
    },
  });

  const watchDescription = form.watch("description") || "";

  // ──────────────────────────────────────────────────────────────────────────
  //  Telemetry Metrics
  // ──────────────────────────────────────────────────────────────────────────
  const metrics = useMemo(() => {
    const totalRoles = roles.length;
    const activeRoles = roles.filter((r) => r.isActive).length;
    const inactiveRoles = totalRoles - activeRoles;
    const activeRate = totalRoles > 0 ? Math.round((activeRoles / totalRoles) * 100) : 0;
    const totalMembers = roles.reduce((sum, r) => sum + (r._count?.members ?? 0), 0);
    const totalBillingRates = roles.reduce((sum, r) => sum + (r._count?.billingRates ?? 0), 0);

    return {
      totalRoles,
      activeRoles,
      inactiveRoles,
      activeRate,
      totalMembers,
      totalBillingRates,
    };
  }, [roles]);

  // ──────────────────────────────────────────────────────────────────────────
  //  Filtered Roles
  // ──────────────────────────────────────────────────────────────────────────
  const filteredRoles = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return roles.filter((role) => {
      if (statusFilter === "ACTIVE" && !role.isActive) return false;
      if (statusFilter === "INACTIVE" && role.isActive) return false;
      if (!q) return true;
      return (
        role.name.toLowerCase().includes(q) ||
        (role.description?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [roles, searchQuery, statusFilter]);

  // ──────────────────────────────────────────────────────────────────────────
  //  Modal Openers
  // ──────────────────────────────────────────────────────────────────────────
  const openCreateModal = () => {
    setEditingRoleId(null);
    form.reset({
      name: "",
      description: "",
      isActive: true,
    });
    setErrorMsg("");
    setSuccessMsg("");
    setIsModalOpen(true);
  };

  const openEditModal = (role: EnrichedProjectRole) => {
    setEditingRoleId(role.id);
    form.reset({
      id: role.id,
      name: role.name,
      description: role.description || "",
      isActive: role.isActive,
    });
    setErrorMsg("");
    setSuccessMsg("");
    setIsModalOpen(true);
  };

  // ──────────────────────────────────────────────────────────────────────────
  //  Form Submission
  // ──────────────────────────────────────────────────────────────────────────
  const onFormSubmit = form.handleSubmit((values) => {
    setErrorMsg("");
    setSuccessMsg("");

    startTransition(async () => {
      const res = await upsertProjectRole(values);
      if (res.success && res.projectRole) {
        const savedRole = res.projectRole as EnrichedProjectRole;

        // Optimistically update local roles
        setRoles((prev) => {
          const idx = prev.findIndex((r) => r.id === savedRole.id);
          if (idx >= 0) {
            const next = [...prev];
            next[idx] = {
              ...next[idx],
              ...savedRole,
              _count: next[idx]._count, // preserve counts
            };
            return next;
          }
          return [savedRole, ...prev];
        });

        setIsModalOpen(false);
        setSuccessMsg(
          editingRoleId
            ? `Project role "${values.name}" updated successfully.`
            : `Project role "${values.name}" created successfully.`
        );
        router.refresh();
      } else {
        setErrorMsg(res.error || "Unable to save project role.");
      }
    });
  });

  // ──────────────────────────────────────────────────────────────────────────
  //  Toggle Active Status with Confirmation
  // ──────────────────────────────────────────────────────────────────────────
  const handleToggleStatus = (role: EnrichedProjectRole) => {
    setErrorMsg("");
    setSuccessMsg("");

    const targetStatus = !role.isActive;

    startTransition(async () => {
      const res = await upsertProjectRole({
        id: role.id,
        name: role.name,
        description: role.description || "",
        isActive: targetStatus,
      });

      if (res.success) {
        setRoles((prev) =>
          prev.map((r) => (r.id === role.id ? { ...r, isActive: targetStatus } : r))
        );
        setConfirmTarget(null);
        setSuccessMsg(
          `Project role "${role.name}" ${targetStatus ? "reactivated" : "deactivated"} successfully.`
        );
        router.refresh();
      } else {
        setErrorMsg(res.error || "Failed to update project role status.");
      }
    });
  };

  // ──────────────────────────────────────────────────────────────────────────
  //  CSV Export
  // ──────────────────────────────────────────────────────────────────────────
  const handleExportCsv = () => {
    if (filteredRoles.length === 0) return;

    const headers = [
      "Role Name",
      "Status",
      "Assigned Personnel Count",
      "Linked Rate Cards Count",
      "Scope & Responsibilities Description",
    ];

    const rows = filteredRoles.map((r) => [
      csvCell(r.name),
      csvCell(r.isActive ? "ACTIVE" : "INACTIVE"),
      csvCell(r._count?.members ?? 0),
      csvCell(r._count?.billingRates ?? 0),
      csvCell(r.description || ""),
    ]);

    const csvContent = [headers.join(","), ...rows.map((r) => r.join(","))].join("\r\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `workpilot_project_roles_${new Date().toISOString().split("T")[0]}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* ─── Feedback Alerts ─── */}
      {successMsg && (
        <div
          role="status"
          className="flex items-center justify-between rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-4 text-sm text-emerald-800 dark:text-emerald-300"
        >
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <span className="font-medium">{successMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setSuccessMsg("")}
            className="text-emerald-700 hover:text-emerald-900 dark:text-emerald-400 dark:hover:text-emerald-200"
          >
            <X className="size-4" />
          </button>
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="flex items-center justify-between rounded-xl border border-destructive/20 bg-destructive/10 p-4 text-sm text-destructive"
        >
          <div className="flex items-center gap-2.5">
            <AlertCircle className="size-4 shrink-0" />
            <span className="font-medium">{errorMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorMsg("")}
            className="text-destructive hover:opacity-80"
          >
            <X className="size-4" />
          </button>
        </div>
      )}

      {/* ─── Project Roles Sub-Telemetry Bar ─── */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {/* Card 1: Total Roles */}
        <div className="flex flex-col justify-between rounded-2xl border border-border bg-card p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
              Defined Personas
            </span>
            <div className="flex size-7 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Briefcase className="size-3.5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              {metrics.totalRoles}
            </span>
            <span className="text-xs text-muted-foreground">Roles</span>
          </div>
          <p className="mt-2 text-[11px] text-muted-foreground">
            Standard delivery job families across timesheets
          </p>
        </div>

        {/* Card 2: Allocation Readiness */}
        <div className="flex flex-col justify-between rounded-2xl border border-border bg-card p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
              Allocation Readiness
            </span>
            <Badge
              variant="outline"
              className="bg-emerald-500/10 font-mono text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 border-emerald-500/20"
            >
              {metrics.activeRate}% Ready
            </Badge>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-bold tracking-tight text-emerald-600 dark:text-emerald-400 sm:text-3xl">
              {metrics.activeRoles}
            </span>
            <span className="text-xs text-muted-foreground">
              / {metrics.totalRoles} Active
            </span>
          </div>
          <p className="mt-2 text-[11px] text-muted-foreground">
            {metrics.inactiveRoles > 0
              ? `${metrics.inactiveRoles} roles retired from new staffing`
              : "All personas eligible for project staffing"}
          </p>
        </div>

        {/* Card 3: Staffing Footprint */}
        <div className="flex flex-col justify-between rounded-2xl border border-border bg-card p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
              Staffing Footprint
            </span>
            <div className="flex size-7 items-center justify-center rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400">
              <Users className="size-3.5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              {metrics.totalMembers}
            </span>
            <span className="text-xs text-muted-foreground">Allocations</span>
          </div>
          <p className="mt-2 text-[11px] text-muted-foreground">
            Project members currently staffed under these roles
          </p>
        </div>

        {/* Card 4: Linked Rate Cards */}
        <div className="flex flex-col justify-between rounded-2xl border border-border bg-card p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
              Rate Card Links
            </span>
            <div className="flex size-7 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400">
              <Coins className="size-3.5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              {metrics.totalBillingRates}
            </span>
            <span className="text-xs text-muted-foreground">Rate Cards</span>
          </div>
          <p className="mt-2 text-[11px] text-muted-foreground">
            Client billable schedules mapped to role seniorities
          </p>
        </div>
      </div>

      {/* ─── Controls & Action Toolbar ─── */}
      <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 shadow-xs lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
          {/* Live Search */}
          <div className="relative w-full sm:w-72">
            <Search className="absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground pointer-events-none" />
            <Input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search roles by title or scope..."
              className="h-9 pl-9 pr-8 text-xs bg-muted/30 focus-visible:bg-background"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>

          {/* Status Filter Segmented Control */}
          <div className="inline-flex rounded-xl border border-border bg-muted/40 p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setStatusFilter("ALL")}
              className={cn(
                "rounded-lg px-3 py-1 font-medium transition",
                statusFilter === "ALL"
                  ? "bg-card text-foreground shadow-xs font-semibold"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              All ({roles.length})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter("ACTIVE")}
              className={cn(
                "rounded-lg px-3 py-1 font-medium transition",
                statusFilter === "ACTIVE"
                  ? "bg-card text-foreground shadow-xs font-semibold"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              Active ({metrics.activeRoles})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter("INACTIVE")}
              className={cn(
                "rounded-lg px-3 py-1 font-medium transition",
                statusFilter === "INACTIVE"
                  ? "bg-card text-foreground shadow-xs font-semibold"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              Inactive ({metrics.inactiveRoles})
            </button>
          </div>
        </div>

        {/* Action Group: View Mode Switcher, CSV Export & Add Button */}
        <div className="flex flex-wrap items-center gap-2">
          {/* View Mode Toggle */}
          <div className="inline-flex rounded-xl border border-border bg-muted/40 p-0.5">
            <button
              type="button"
              onClick={() => setViewMode("table")}
              title="Ledger Table View"
              className={cn(
                "flex size-8 items-center justify-center rounded-lg transition",
                viewMode === "table"
                  ? "bg-card text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <TableIcon className="size-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode("cards")}
              title="Bento Cards View"
              className={cn(
                "flex size-8 items-center justify-center rounded-lg transition",
                viewMode === "cards"
                  ? "bg-card text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <LayoutGrid className="size-3.5" />
            </button>
          </div>

          {/* Export CSV */}
          <Button
            variant="outline"
            size="sm"
            onClick={handleExportCsv}
            disabled={filteredRoles.length === 0}
            className="h-9 gap-1.5 text-xs font-medium"
          >
            <Download className="size-3.5 text-muted-foreground" />
            <span>Export CSV</span>
          </Button>

          {/* Add New Role */}
          <Button
            size="sm"
            onClick={openCreateModal}
            className="h-9 gap-1.5 text-xs font-semibold shadow-xs"
          >
            <Plus className="size-3.5" />
            <span>New Project Role</span>
          </Button>
        </div>
      </div>

      {/* ─── Empty States ─── */}
      {filteredRoles.length === 0 && (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card/60 p-12 text-center">
          <div className="flex size-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
            <Briefcase className="size-6" />
          </div>
          <h3 className="mt-4 text-sm font-semibold text-foreground">
            {searchQuery ? "No matching project roles found" : "No project roles catalogued"}
          </h3>
          <p className="mt-1 max-w-sm text-xs text-muted-foreground">
            {searchQuery
              ? `No roles match the query "${searchQuery}". Clear your search or adjust the status filter.`
              : "Define standard job personas (e.g., Solutions Architect, Senior Developer) to begin staffing project teams and configuring rate cards."}
          </p>
          <div className="mt-5 flex gap-2">
            {searchQuery && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setSearchQuery("")}
                className="h-8 text-xs"
              >
                Clear Search
              </Button>
            )}
            <Button
              size="sm"
              onClick={openCreateModal}
              className="h-8 text-xs font-semibold gap-1.5"
            >
              <Plus className="size-3.5" />
              <span>Define Project Role</span>
            </Button>
          </div>
        </div>
      )}

      {/* ─── Mode 1: High-Density Ledger Table View ─── */}
      {viewMode === "table" && filteredRoles.length > 0 && (
        <div className="rounded-2xl border border-border bg-card shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-border bg-muted/40 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                  <th className="px-5 py-3.5 font-medium">Role &amp; Identity</th>
                  <th className="px-5 py-3.5 font-medium">Scope &amp; Responsibilities</th>
                  <th className="px-5 py-3.5 font-medium text-center">Assigned Staff</th>
                  <th className="px-5 py-3.5 font-medium text-center">Rate Cards</th>
                  <th className="px-5 py-3.5 font-medium">Allocation Status</th>
                  <th className="px-5 py-3.5 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {filteredRoles.map((role) => {
                  const membersCount = role._count?.members ?? 0;
                  const billingRatesCount = role._count?.billingRates ?? 0;

                  return (
                    <tr
                      key={role.id}
                      className="group transition-colors hover:bg-muted/20"
                    >
                      {/* 1. Role Name */}
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-2.5">
                          <span
                            className={cn(
                              "size-2 rounded-full shrink-0",
                              role.isActive
                                ? "bg-emerald-500 shadow-xs shadow-emerald-500/50"
                                : "bg-muted-foreground/40"
                            )}
                          />
                          <div className="min-w-0">
                            <span className="font-semibold text-foreground group-hover:text-primary transition-colors">
                              {role.name}
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* 2. Scope Description */}
                      <td className="px-5 py-3.5 max-w-md">
                        {role.description ? (
                          <p
                            className="text-xs text-muted-foreground line-clamp-2 leading-relaxed"
                            title={role.description}
                          >
                            {role.description}
                          </p>
                        ) : (
                          <span className="text-xs italic text-muted-foreground/60">
                            No scope description specified
                          </span>
                        )}
                      </td>

                      {/* 3. Assigned Staff Count */}
                      <td className="px-5 py-3.5 text-center">
                        <span
                          className={cn(
                            "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-mono text-[11px] font-medium border",
                            membersCount > 0
                              ? "bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-500/20 font-semibold"
                              : "bg-muted/50 text-muted-foreground border-transparent"
                          )}
                        >
                          <Users className="size-3" />
                          <span>
                            {membersCount}{" "}
                            {membersCount === 1 ? "Member" : "Members"}
                          </span>
                        </span>
                      </td>

                      {/* 4. Linked Rate Cards Count */}
                      <td className="px-5 py-3.5 text-center">
                        <span
                          className={cn(
                            "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-mono text-[11px] font-medium border",
                            billingRatesCount > 0
                              ? "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/20 font-semibold"
                              : "bg-muted/50 text-muted-foreground border-transparent"
                          )}
                        >
                          <Coins className="size-3" />
                          <span>
                            {billingRatesCount}{" "}
                            {billingRatesCount === 1 ? "Rate" : "Rates"}
                          </span>
                        </span>
                      </td>

                      {/* 5. Allocation Status */}
                      <td className="px-5 py-3.5">
                        <Badge
                          variant="outline"
                          className={cn(
                            "text-[10px] font-medium",
                            role.isActive
                              ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20"
                              : "bg-muted text-muted-foreground border-transparent"
                          )}
                        >
                          {role.isActive ? "Available" : "Inactive"}
                        </Badge>
                      </td>

                      {/* 6. Actions */}
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => openEditModal(role)}
                            className="h-7 text-xs font-medium hover:bg-muted"
                          >
                            <Edit2 className="size-3.5 mr-1" />
                            <span>Edit</span>
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setConfirmTarget(role)}
                            title={
                              role.isActive
                                ? "Deactivate role (hide from new allocations)"
                                : "Reactivate role (enable for allocations)"
                            }
                            className={cn(
                              "h-7 text-xs",
                              role.isActive
                                ? "text-destructive hover:bg-destructive/10"
                                : "text-emerald-600 hover:bg-emerald-500/10"
                            )}
                          >
                            <Power className="size-3.5" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ─── Mode 2: Bento Dossier Cards View ─── */}
      {viewMode === "cards" && filteredRoles.length > 0 && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredRoles.map((role) => {
            const membersCount = role._count?.members ?? 0;
            const billingRatesCount = role._count?.billingRates ?? 0;

            return (
              <div
                key={role.id}
                className="group flex flex-col justify-between rounded-2xl border border-border bg-card p-5 shadow-xs transition hover:border-primary/40 hover:shadow-sm"
              >
                <div>
                  {/* Card Header */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                        <Briefcase className="size-4" />
                      </div>
                      <div className="min-w-0">
                        <h4 className="text-sm font-semibold text-foreground group-hover:text-primary transition-colors truncate">
                          {role.name}
                        </h4>
                        <span className="font-mono text-[10px] text-muted-foreground uppercase tracking-wider">
                          Delivery Persona
                        </span>
                      </div>
                    </div>
                    <Badge
                      variant="outline"
                      className={cn(
                        "text-[10px] shrink-0 font-medium",
                        role.isActive
                          ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20"
                          : "bg-muted text-muted-foreground border-transparent"
                      )}
                    >
                      {role.isActive ? "Available" : "Inactive"}
                    </Badge>
                  </div>

                  {/* Description / Scope */}
                  <div className="mt-4">
                    {role.description ? (
                      <p className="text-xs text-muted-foreground line-clamp-3 leading-relaxed">
                        {role.description}
                      </p>
                    ) : (
                      <p className="text-xs italic text-muted-foreground/60">
                        No scope description specified for this delivery persona.
                      </p>
                    )}
                  </div>
                </div>

                {/* Footprint Metrics & Card Footer */}
                <div className="mt-5 space-y-3 pt-4 border-t border-border/60">
                  <div className="grid grid-cols-2 gap-2 text-center">
                    <div className="rounded-lg border border-border/50 bg-muted/30 p-2">
                      <span className="text-[9px] uppercase font-mono text-muted-foreground block">
                        Assigned Staff
                      </span>
                      <span className="font-mono text-xs font-bold text-foreground flex items-center justify-center gap-1 mt-0.5">
                        <Users className="size-3 text-blue-500" />
                        {membersCount} {membersCount === 1 ? "Member" : "Members"}
                      </span>
                    </div>
                    <div className="rounded-lg border border-border/50 bg-muted/30 p-2">
                      <span className="text-[9px] uppercase font-mono text-muted-foreground block">
                        Rate Cards
                      </span>
                      <span className="font-mono text-xs font-bold text-foreground flex items-center justify-center gap-1 mt-0.5">
                        <Coins className="size-3 text-amber-500" />
                        {billingRatesCount} {billingRatesCount === 1 ? "Rate" : "Rates"}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => openEditModal(role)}
                      className="h-8 text-xs font-medium gap-1.5 flex-1 mr-2"
                    >
                      <Edit2 className="size-3 text-muted-foreground" />
                      <span>Edit Scope</span>
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setConfirmTarget(role)}
                      title={role.isActive ? "Deactivate role" : "Reactivate role"}
                      className={cn(
                        "h-8 text-xs px-2.5",
                        role.isActive
                          ? "text-destructive hover:bg-destructive/10"
                          : "text-emerald-600 hover:bg-emerald-500/10"
                      )}
                    >
                      <Power className="size-3.5" />
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ─── Universal Add / Edit Project Role Modal ─── */}
      <Dialog
        open={isModalOpen}
        onOpenChange={(open) => !isPending && setIsModalOpen(open)}
      >
        <DialogContent className="w-[calc(100%-2rem)] sm:max-w-xl max-h-[88dvh] overflow-y-auto overflow-x-hidden p-6 sm:p-7">
          <DialogHeader className="text-left space-y-1.5">
            <div className="flex items-center gap-2">
              <div className="flex size-7 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Briefcase className="size-4" />
              </div>
              <DialogTitle className="font-display text-lg font-semibold tracking-tight">
                {editingRoleId ? "Edit Project Role" : "New Project Role"}
              </DialogTitle>
            </div>
            <DialogDescription className="text-xs text-muted-foreground leading-relaxed">
              Standardized delivery roles govern timesheet classification, resource
              allocations, and client rate cards across delivery projects.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={onFormSubmit} className="mt-5 space-y-4">
            {/* Field 1: Role Name */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="role-name" className="text-xs font-medium">
                  Role Title <span className="text-destructive">*</span>
                </Label>
                <span className="text-[10px] text-muted-foreground font-mono">
                  Max 100 chars
                </span>
              </div>
              <Input
                id="role-name"
                {...form.register("name")}
                placeholder="e.g. Solutions Architect, Senior Consultant"
                maxLength={100}
                className="h-9 text-xs"
                disabled={isPending}
                aria-invalid={!!form.formState.errors.name}
              />
              {form.formState.errors.name && (
                <p className="text-[11px] font-medium text-destructive">
                  {form.formState.errors.name.message}
                </p>
              )}

              {/* Suggestion Chips */}
              {!editingRoleId && (
                <div className="pt-2">
                  <p className="text-[10px] text-muted-foreground font-medium mb-1.5 flex items-center gap-1">
                    <Sparkles className="size-3 text-amber-500" />
                    <span>Quick presets:</span>
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {ROLE_SUGGESTIONS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => form.setValue("name", preset, { shouldValidate: true })}
                        className="rounded-md border border-border/60 bg-muted/40 px-2 py-0.5 text-[10px] text-muted-foreground hover:bg-muted hover:text-foreground transition"
                      >
                        + {preset}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Field 2: Description / Scope */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="role-description" className="text-xs font-medium">
                  Scope of Responsibilities &amp; Seniority (Optional)
                </Label>
                <span className="text-[10px] text-muted-foreground font-mono">
                  {watchDescription.length}/1000
                </span>
              </div>
              <Textarea
                id="role-description"
                {...form.register("description")}
                placeholder="Describe key responsibilities, deliverables, required experience, and project staffing expectations..."
                rows={3}
                maxLength={1000}
                className="text-xs resize-none"
                disabled={isPending}
              />
            </div>

            {/* Field 3: Active Status Checkbox */}
            <div className="rounded-xl border border-border/80 bg-muted/20 p-3.5">
              <label className="flex items-start gap-3 cursor-pointer select-none">
                <Checkbox
                  checked={form.watch("isActive")}
                  onCheckedChange={(checked) =>
                    form.setValue("isActive", Boolean(checked))
                  }
                  disabled={isPending}
                  className="mt-0.5"
                />
                <div className="space-y-0.5">
                  <span className="text-xs font-semibold text-foreground block">
                    Available for New Project Allocations
                  </span>
                  <p className="text-[11px] text-muted-foreground leading-normal">
                    When active, Delivery Managers can assign employees under this
                    persona and configure billable project rate cards.
                  </p>
                </div>
              </label>
            </div>

            {/* Neutralized Footer */}
            <DialogFooter className="mx-0 mb-0 mt-6 p-0 bg-transparent border-t border-border pt-4 w-full flex items-center justify-end gap-2.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsModalOpen(false)}
                disabled={isPending}
                className="h-9 text-xs"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={isPending}
                className="h-9 text-xs font-semibold gap-1.5"
              >
                {isPending && <Loader2 className="size-3.5 animate-spin" />}
                <span>
                  {editingRoleId
                    ? isPending
                      ? "Saving Changes…"
                      : "Save Role Changes"
                    : isPending
                      ? "Creating…"
                      : "Create Project Role"}
                </span>
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ─── Deactivation Confirmation Dialog ─── */}
      <Dialog
        open={!!confirmTarget}
        onOpenChange={(open) => !open && !isPending && setConfirmTarget(null)}
      >
        <DialogContent className="w-[calc(100%-2rem)] sm:max-w-md p-6">
          <DialogHeader className="text-left space-y-2">
            <div className="flex items-center gap-2.5">
              <div
                className={cn(
                  "flex size-8 items-center justify-center rounded-xl",
                  confirmTarget?.isActive
                    ? "bg-destructive/10 text-destructive"
                    : "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                )}
              >
                <Power className="size-4" />
              </div>
              <DialogTitle className="font-display text-base font-semibold tracking-tight">
                {confirmTarget?.isActive
                  ? `Deactivate ${confirmTarget?.name}?`
                  : `Reactivate ${confirmTarget?.name}?`}
              </DialogTitle>
            </div>
            <DialogDescription className="text-xs text-muted-foreground leading-relaxed">
              {confirmTarget?.isActive ? (
                <>
                  Deactivating this role will prevent project managers from selecting{" "}
                  <strong className="text-foreground">{confirmTarget?.name}</strong>{" "}
                  for new team member allocations or billing rate cards. Existing
                  project staffing and historical timesheet records will remain intact.
                </>
              ) : (
                <>
                  Reactivating this role will immediately restore{" "}
                  <strong className="text-foreground">{confirmTarget?.name}</strong>{" "}
                  in resource allocation selectors and project rate card menus.
                </>
              )}
            </DialogDescription>
          </DialogHeader>

          {confirmTarget && (confirmTarget._count?.members ?? 0) > 0 && (
            <div className="rounded-xl border border-amber-500/20 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-300 flex items-center gap-2">
              <Users className="size-4 shrink-0 text-amber-600 dark:text-amber-400" />
              <span>
                <strong>{confirmTarget._count?.members} team members</strong> are
                currently assigned to this role across delivery projects.
              </span>
            </div>
          )}

          <DialogFooter className="mx-0 mb-0 mt-6 p-0 bg-transparent border-t border-border pt-4 w-full flex items-center justify-end gap-2.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setConfirmTarget(null)}
              disabled={isPending}
              className="h-9 text-xs"
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant={confirmTarget?.isActive ? "destructive" : "default"}
              size="sm"
              disabled={isPending}
              onClick={() => confirmTarget && handleToggleStatus(confirmTarget)}
              className="h-9 text-xs font-semibold gap-1.5"
            >
              {isPending && <Loader2 className="size-3.5 animate-spin" />}
              <span>
                {confirmTarget?.isActive
                  ? isPending
                    ? "Deactivating…"
                    : "Confirm Deactivation"
                  : isPending
                    ? "Reactivating…"
                    : "Confirm Reactivation"}
              </span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
