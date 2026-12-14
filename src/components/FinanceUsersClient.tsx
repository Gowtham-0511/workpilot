"use client";

import React, { useState, useTransition, useMemo } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { deactivationFormSchema } from "@/lib/users/rules";
import { updateEmployeeStatus } from "@/actions/user-status";
import { useRouter } from "next/navigation";
import {
  Search,
  Edit2,
  UserPlus,
  Loader2,
  UserCheck,
  Power,
  Download,
  CheckCircle2,
  ShieldCheck,
  Users2,
  AlertTriangle,
  LayoutGrid,
  Table as TableIcon,
  X,
  AlertCircle,
  Briefcase,
  Building2,
  Globe2,
  Mail,
  Phone,
  Layers,
  Sparkles,
  ArrowUpDown,
  FilterX,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import type {
  EnrichedUser,
  EnrichedCountry,
  EnrichedDepartment,
  EnrichedDesignation,
  EnrichedRole,
} from "@/lib/users/rules";
import {
  upsertUser,
  bulkUpdateReportingManagers,
} from "@/actions/admin";

interface FinanceUsersClientProps {
  initialUsers: EnrichedUser[];
  countries: EnrichedCountry[];
  departments: EnrichedDepartment[];
  designations: EnrichedDesignation[];
  roles: EnrichedRole[];
}

function initials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
}

/** RFC 4180 CSV cell formatter with formula injection defense */
function csvCell(val: unknown): string {
  if (val === null || val === undefined) return '""';
  let str = String(val);
  if (/^[=\+\-\@\t\r]/.test(str)) {
    str = "'" + str;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

export default function FinanceUsersClient({
  initialUsers,
  countries,
  departments,
  designations,
  roles,
}: FinanceUsersClientProps) {
  const router = useRouter();
  const users = initialUsers;
  const [isPending, startTransition] = useTransition();

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<
    "ALL" | "ACTIVE" | "ON_LEAVE" | "INACTIVE"
  >("ALL");
  const [deptFilter, setDeptFilter] = useState("ALL");
  const [countryFilter, setCountryFilter] = useState("ALL");
  const [managerFilter, setManagerFilter] = useState<
    "ALL" | "ASSIGNED" | "UNASSIGNED"
  >("ALL");
  const [viewMode, setViewMode] = useState<"table" | "cards">("table");

  // Multi-Selection State
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);

  // Notifications
  const [successMsg, setSuccessMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  // Add / Edit Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editUserId, setEditUserId] = useState<string | null>(null);

  // Form State
  const [formData, setFormData] = useState({
    employeeCode: "",
    firstName: "",
    lastName: "",
    displayName: "",
    email: "",
    phone: "",
    employmentType: "FULL_TIME",
    status: "ACTIVE",
    joiningDate: new Date().toISOString().split("T")[0],
    exitDate: "",
    isActive: true,
    canManageProjects: false,
    countryId: countries[0]?.id || "",
    departmentId: departments[0]?.id || "",
    designationId: designations[0]?.id || "",
    roleIds: [] as string[],
    managerId: "",
  });

  // Bulk Manager Modal State
  const [isBulkModalOpen, setIsBulkModalOpen] = useState(false);
  const [bulkManagerId, setBulkManagerId] = useState<string>("");

  const exitForm = useForm<{ exitDate: string }>({ resolver: zodResolver(deactivationFormSchema), defaultValues: { exitDate: "" } });

  // Deactivate Confirmation Modal State
  const [confirmTarget, setConfirmTarget] = useState<EnrichedUser | null>(null);

  // ──────────────────────────────────────────────────────────────────────────
  //  Filtered Users
  // ──────────────────────────────────────────────────────────────────────────
  const filteredUsers = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();

    return users.filter((u) => {
      // 1. Status Filter
      if (statusFilter === "ACTIVE" && (!u.isActive || u.status !== "ACTIVE"))
        return false;
      if (statusFilter === "ON_LEAVE" && u.status !== "ON_LEAVE") return false;
      if (
        statusFilter === "INACTIVE" &&
        u.isActive &&
        u.status !== "TERMINATED" &&
        u.status !== "INACTIVE"
      )
        return false;

      // 2. Department Filter
      if (deptFilter !== "ALL" && u.departmentId !== deptFilter) return false;

      // 3. Country Filter
      if (countryFilter !== "ALL" && u.countryId !== countryFilter) return false;

      // 4. Manager Filter
      if (managerFilter === "ASSIGNED" && !u.reportingManager) return false;
      if (managerFilter === "UNASSIGNED" && u.reportingManager) return false;

      // 5. Search Text
      if (!q) return true;
      return (
        u.displayName.toLowerCase().includes(q) ||
        u.employeeCode.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.department?.name.toLowerCase().includes(q) ?? false) ||
        (u.designation?.name.toLowerCase().includes(q) ?? false) ||
        (u.country?.name.toLowerCase().includes(q) ?? false) ||
        (u.reportingManager?.displayName.toLowerCase().includes(q) ?? false)
      );
    });
  }, [
    users,
    searchQuery,
    statusFilter,
    deptFilter,
    countryFilter,
    managerFilter,
  ]);

  // ──────────────────────────────────────────────────────────────────────────
  //  Multi-Select Helpers
  // ──────────────────────────────────────────────────────────────────────────
  const isAllSelected =
    filteredUsers.length > 0 &&
    filteredUsers.every((u) => selectedUserIds.includes(u.id));

  const toggleSelectAll = () => {
    if (isAllSelected) {
      setSelectedUserIds([]);
    } else {
      setSelectedUserIds(filteredUsers.map((u) => u.id));
    }
  };

  const toggleSelectUser = (id: string) => {
    setSelectedUserIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  // ──────────────────────────────────────────────────────────────────────────
  //  Modal Openers
  // ──────────────────────────────────────────────────────────────────────────
  const openAddModal = () => {
    setEditUserId(null);
    setFormData({
      employeeCode: "",
      firstName: "",
      lastName: "",
      displayName: "",
      email: "",
      phone: "",
      employmentType: "FULL_TIME",
      status: "ACTIVE",
      joiningDate: new Date().toISOString().split("T")[0],
      exitDate: "",
      isActive: true,
      canManageProjects: false,
      countryId: countries[0]?.id || "",
      departmentId: departments[0]?.id || "",
      designationId: designations[0]?.id || "",
      roleIds: [],
      managerId: "",
    });
    setErrorMsg("");
    setSuccessMsg("");
    setIsModalOpen(true);
  };

  const openEditModal = (user: EnrichedUser) => {
    setEditUserId(user.id);
    setFormData({
      employeeCode: user.employeeCode,
      firstName: user.firstName,
      lastName: user.lastName,
      displayName: user.displayName,
      email: user.email,
      phone: user.phone || "",
      employmentType: user.employmentType,
      status: user.status,
      joiningDate: user.joiningDate
        ? new Date(user.joiningDate).toISOString().split("T")[0]
        : "",
      exitDate: user.exitDate
        ? new Date(user.exitDate).toISOString().split("T")[0]
        : "",
      isActive: user.isActive,
      canManageProjects: user.canManageProjects,
      countryId: user.countryId || countries[0]?.id || "",
      departmentId: user.departmentId || departments[0]?.id || "",
      designationId: user.designationId || designations[0]?.id || "",
      roleIds: user.userRoles.map((ur) => ur.role.id),
      managerId: user.reportingManager?.id || "",
    });
    setErrorMsg("");
    setSuccessMsg("");
    setIsModalOpen(true);
  };

  // ──────────────────────────────────────────────────────────────────────────
  //  Form Submit
  // ──────────────────────────────────────────────────────────────────────────
  const handleSubmitForm = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");

    if (
      !formData.employeeCode.trim() ||
      !formData.firstName.trim() ||
      !formData.lastName.trim() ||
      !formData.email.trim()
    ) {
      setErrorMsg("Please fill in all required fields (code, names, email).");
      return;
    }

    startTransition(async () => {
      // Automatic display name fallback if empty
      const dName =
        formData.displayName.trim() ||
        `${formData.firstName.trim()} ${formData.lastName.trim()}`;

      const res = await upsertUser({
        id: editUserId || undefined,
        employeeCode: formData.employeeCode.trim().toUpperCase(),
        firstName: formData.firstName.trim(),
        lastName: formData.lastName.trim(),
        displayName: dName,
        email: formData.email.trim().toLowerCase(),
        phone: formData.phone.trim() || undefined,
        employmentType: formData.employmentType as any,
        status: formData.status as any,
        joiningDate: new Date(formData.joiningDate).toISOString(),
        exitDate: formData.exitDate ? new Date(formData.exitDate).toISOString() : null,
        isActive: formData.isActive,
        canManageProjects: formData.canManageProjects,
        countryId: formData.countryId,
        departmentId: formData.departmentId,
        designationId: formData.designationId,
        roleIds: formData.roleIds,
        managerId: formData.managerId,
      });

      if (res.success && res.user) {
        setIsModalOpen(false);
        setSuccessMsg(
          editUserId
            ? `Employee profile "${dName}" updated successfully.`
            : `Employee profile "${dName}" created successfully.`
        );
        router.refresh();
      } else {
        setErrorMsg(res.error || "Failed to save employee profile.");
      }
    });
  };

  // ──────────────────────────────────────────────────────────────────────────
  //  Status Toggle with Confirmation
  // ──────────────────────────────────────────────────────────────────────────
  const handleToggleStatus = (user: EnrichedUser, exitDate?: string) => {
    setErrorMsg("");
    setSuccessMsg("");

    const targetActive = !user.isActive;

    startTransition(async () => {
      const res = await updateEmployeeStatus(targetActive
        ? { userId: user.id, isActive: true }
        : { userId: user.id, isActive: false, exitDate: exitDate ?? "" });

      if (res.success) {
        setConfirmTarget(null);
        setSuccessMsg(
          `Employee "${user.displayName}" ${targetActive ? "reactivated" : "deactivated"} successfully.`
        );
        router.refresh();
      } else {
        exitForm.setError("root", { message: res.error || "Failed to update employee status." });
      }
    });
  };

  // ──────────────────────────────────────────────────────────────────────────
  //  Bulk Reporting Manager Assignment
  // ──────────────────────────────────────────────────────────────────────────
  const handleBulkManagerSubmit = () => {
    if (selectedUserIds.length === 0) return;
    setErrorMsg("");
    setSuccessMsg("");

    startTransition(async () => {
      const managerIdParam = bulkManagerId === "" ? null : bulkManagerId;
      const res = await bulkUpdateReportingManagers(
        selectedUserIds,
        managerIdParam
      );

      if (res.success) {
        setIsBulkModalOpen(false);
        const assignedManager = users.find((u) => u.id === bulkManagerId);
        setSuccessMsg(
          `Updated reporting manager for ${selectedUserIds.length} employee${
            selectedUserIds.length === 1 ? "" : "s"
          } to ${assignedManager ? assignedManager.displayName : "None (Unassigned)"}.`
        );
        setSelectedUserIds([]);
        router.refresh();
      } else {
        setErrorMsg(res.error || "Failed to update reporting managers.");
      }
    });
  };

  // ──────────────────────────────────────────────────────────────────────────
  //  CSV Export
  // ──────────────────────────────────────────────────────────────────────────
  const handleExportCsv = () => {
    if (filteredUsers.length === 0) return;

    const headers = [
      "Employee Code",
      "Display Name",
      "First Name",
      "Last Name",
      "Email",
      "Phone",
      "Country Code",
      "Country Name",
      "Department",
      "Designation",
      "Reporting Manager Name",
      "Reporting Manager Code",
      "Employment Type",
      "Status",
      "Active For Timesheets",
    ];

    const rows = filteredUsers.map((u) => [
      csvCell(u.employeeCode),
      csvCell(u.displayName),
      csvCell(u.firstName),
      csvCell(u.lastName),
      csvCell(u.email),
      csvCell(u.phone || ""),
      csvCell(u.country?.code || ""),
      csvCell(u.country?.name || ""),
      csvCell(u.department?.name || ""),
      csvCell(u.designation?.name || ""),
      csvCell(u.reportingManager?.displayName || "Unassigned"),
      csvCell(u.reportingManager?.employeeCode || ""),
      csvCell(u.employmentType),
      csvCell(u.status),
      csvCell(u.isActive ? "YES" : "NO"),
    ]);

    const csvContent = [headers.join(","), ...rows.map((r) => r.join(","))].join("\r\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `workpilot_workforce_directory_${new Date().toISOString().split("T")[0]}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const hasActiveFilters =
    searchQuery !== "" ||
    statusFilter !== "ALL" ||
    deptFilter !== "ALL" ||
    countryFilter !== "ALL" ||
    managerFilter !== "ALL";

  const resetAllFilters = () => {
    setSearchQuery("");
    setStatusFilter("ALL");
    setDeptFilter("ALL");
    setCountryFilter("ALL");
    setManagerFilter("ALL");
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

      {/* ─── Control Bar: Search, Filters, Bulk Actions & Views ─── */}
      <div className="space-y-3 rounded-2xl border border-border bg-card p-4 shadow-xs">
        {/* Top Controls Row */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
            {/* Live Search */}
            <div className="relative w-full sm:w-72">
              <Search className="absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground pointer-events-none" />
              <Input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by name, code, email, role..."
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

            {/* Status Segmented Control */}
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
                All ({users.length})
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
                Active ({users.filter((u) => u.isActive && u.status === "ACTIVE").length})
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter("ON_LEAVE")}
                className={cn(
                  "rounded-lg px-3 py-1 font-medium transition",
                  statusFilter === "ON_LEAVE"
                    ? "bg-card text-foreground shadow-xs font-semibold"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                On Leave ({users.filter((u) => u.status === "ON_LEAVE").length})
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
                Inactive (
                {
                  users.filter(
                    (u) =>
                      !u.isActive ||
                      u.status === "TERMINATED" ||
                      u.status === "INACTIVE"
                  ).length
                }
                )
              </button>
            </div>
          </div>

          {/* Action Group: View Mode Switcher, CSV Export & Add Button */}
          <div className="flex flex-wrap items-center gap-2">
            {/* View Mode Switcher */}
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
              disabled={filteredUsers.length === 0}
              className="h-9 gap-1.5 text-xs font-medium"
            >
              <Download className="size-3.5 text-muted-foreground" />
              <span>Export CSV</span>
            </Button>

            {/* Add Employee */}
            <Button
              size="sm"
              onClick={openAddModal}
              className="h-9 gap-1.5 text-xs font-semibold shadow-xs"
            >
              <UserPlus className="size-3.5" />
              <span>Add Employee</span>
            </Button>
          </div>
        </div>

        {/* Secondary Filter Row: Department, Country, Manager Line */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-border/60 text-xs">
          {/* Department Filter */}
          <select
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            className="h-8 rounded-lg border border-border bg-muted/30 px-2.5 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
          >
            <option value="ALL">All Departments ({departments.length})</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>

          {/* Country Filter */}
          <select
            value={countryFilter}
            onChange={(e) => setCountryFilter(e.target.value)}
            className="h-8 rounded-lg border border-border bg-muted/30 px-2.5 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
          >
            <option value="ALL">All Operating Countries ({countries.length})</option>
            {countries.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.code})
              </option>
            ))}
          </select>

          {/* Reporting Line Filter */}
          <select
            value={managerFilter}
            onChange={(e) => setManagerFilter(e.target.value as any)}
            className="h-8 rounded-lg border border-border bg-muted/30 px-2.5 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
          >
            <option value="ALL">All Approver Lines</option>
            <option value="ASSIGNED">Has Reporting Manager</option>
            <option value="UNASSIGNED">Unassigned (Needs Approver)</option>
          </select>

          {/* Reset Filters Button */}
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetAllFilters}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground hover:text-foreground transition ml-auto"
            >
              <FilterX className="size-3" />
              <span>Reset Filters</span>
            </button>
          )}
        </div>

        {/* Bulk Actions Floating/Docked Strip */}
        {selectedUserIds.length > 0 && (
          <div className="flex items-center justify-between rounded-xl border border-primary/20 bg-primary/5 p-3 text-xs">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-primary">
                {selectedUserIds.length} employee
                {selectedUserIds.length === 1 ? "" : "s"} selected
              </span>
              <button
                type="button"
                onClick={() => setSelectedUserIds([])}
                className="text-[11px] text-muted-foreground hover:text-foreground underline ml-2"
              >
                Clear Selection
              </button>
            </div>
            <Button
              size="sm"
              onClick={() => {
                setBulkManagerId("");
                setIsBulkModalOpen(true);
              }}
              className="h-8 gap-1.5 text-xs font-semibold"
            >
              <Users2 className="size-3.5" />
              <span>Assign Reporting Manager ({selectedUserIds.length})</span>
            </Button>
          </div>
        )}
      </div>

      {/* ─── Results Counter ─── */}
      <div className="flex items-center justify-between px-1 text-xs text-muted-foreground">
        <span>
          Showing{" "}
          <strong className="font-mono text-foreground">
            {filteredUsers.length}
          </strong>{" "}
          {filteredUsers.length === 1 ? "employee" : "employees"}
          {filteredUsers.length !== users.length &&
            ` (filtered from ${users.length} total)`}
        </span>
      </div>

      {/* ─── Empty State ─── */}
      {filteredUsers.length === 0 && (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card/60 p-12 text-center">
          <div className="flex size-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
            <Users2 className="size-6" />
          </div>
          <h3 className="mt-4 text-sm font-semibold text-foreground">
            No employees match criteria
          </h3>
          <p className="mt-1 max-w-sm text-xs text-muted-foreground">
            {hasActiveFilters
              ? "No employee records match the active search query or filter combination."
              : "No employees registered yet. Add employee profiles to establish reporting lines and timesheet approval workflows."}
          </p>
          <div className="mt-5 flex gap-2">
            {hasActiveFilters && (
              <Button
                variant="outline"
                size="sm"
                onClick={resetAllFilters}
                className="h-8 text-xs"
              >
                Reset All Filters
              </Button>
            )}
            <Button
              size="sm"
              onClick={openAddModal}
              className="h-8 text-xs font-semibold gap-1.5"
            >
              <UserPlus className="size-3.5" />
              <span>Add Employee Profile</span>
            </Button>
          </div>
        </div>
      )}

      {/* ─── Mode 1: High-Density Ledger Table View ─── */}
      {viewMode === "table" && filteredUsers.length > 0 && (
        <div className="rounded-2xl border border-border bg-card shadow-xs overflow-hidden">
          <div className="overflow-x-auto" role="region" aria-label="Employee directory" tabIndex={0}>
            <table className="w-full min-w-[1320px] table-fixed text-left text-sm border-collapse">
              <colgroup>
                <col className="w-[4%]" />
                <col className="w-[21%]" />
                <col className="w-[21%]" />
                <col className="w-[18%]" />
                <col className="w-[17%]" />
                <col className="w-[8%]" />
                <col className="w-[11%]" />
              </colgroup>
              <thead className="[&_th]:bg-[color-mix(in_oklab,var(--muted)_40%,var(--card))]">
                <tr className="border-b border-border text-xs text-muted-foreground">
                  <th className="w-10 px-4 py-5 text-center">
                    <Checkbox
                      checked={isAllSelected}
                      onCheckedChange={toggleSelectAll}
                      aria-label="Select all"
                    />
                  </th>
                  <th className="px-4 py-5 font-medium">Employee &amp; Code</th>
                  <th className="px-4 py-5 font-medium">Contact &amp; Region</th>
                  <th className="px-4 py-5 font-medium">Department &amp; Role</th>
                  <th className="px-4 py-5 font-medium">Reporting Manager</th>
                  <th className="px-4 py-5 font-medium">Status</th>
                  <th className="sticky right-0 z-10 px-3 py-5 font-medium text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {filteredUsers.map((user) => {
                  const isSelected = selectedUserIds.includes(user.id);

                  return (
                    <tr
                      key={user.id}
                      className={cn(
                        "group transition-colors hover:bg-muted/20",
                        isSelected && "bg-primary/5"
                      )}
                    >
                      {/* Selection Checkbox */}
                      <td className="w-10 px-4 py-5 text-center">
                        <Checkbox
                          checked={isSelected}
                          onCheckedChange={() => toggleSelectUser(user.id)}
                          aria-label={`Select ${user.displayName}`}
                        />
                      </td>

                      {/* Employee & Code */}
                      <td className="px-4 py-5">
                        <div className="flex items-center gap-2.5">
                          <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 font-mono text-xs font-bold text-primary ring-1 ring-inset ring-primary/20">
                            {initials(user.displayName) || "—"}
                          </div>
                          <div className="min-w-0">
                            <span className="font-semibold text-foreground group-hover:text-primary transition-colors block break-words leading-relaxed">
                              {user.displayName}
                            </span>
                            <span className="text-xs text-muted-foreground block mt-1">
                              {user.employeeCode}
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* Contact & Region */}
                      <td className="px-4 py-5">
                        <div className="space-y-1.5">
                          <div className="flex items-center gap-1.5 text-foreground truncate max-w-xs">
                            <Mail className="size-3 text-muted-foreground shrink-0" />
                            <a
                              href={`mailto:${user.email}`}
                              className="hover:underline truncate"
                              aria-label={user.isActive ? `Deactivate ${user.displayName}` : `Reactivate ${user.displayName}`}
                            title={user.email}
                            >
                              {user.email}
                            </a>
                          </div>
                          {user.country && (
                            <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                              <Globe2 className="size-3 shrink-0" />
                              <span>
                                {user.country.code} · {user.country.name}
                              </span>
                            </div>
                          )}
                        </div>
                      </td>

                      {/* Department & Seniority */}
                      <td className="px-4 py-5">
                        <div className="space-y-1.5">
                          <span className="font-medium text-foreground block">
                            {user.department?.name || "No Department"}
                          </span>
                          {user.designation && (
                            <span className="flex items-start gap-1.5 text-xs leading-relaxed text-muted-foreground">
                              <Briefcase className="mt-0.5 size-3 shrink-0" />
                              <span>{user.designation.name}</span>
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Reporting Manager */}
                      <td className="px-4 py-5">
                        {user.reportingManager ? (
                          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
                            <ShieldCheck className="size-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                            <span className="font-medium text-foreground break-words">
                              {user.reportingManager.displayName}
                            </span>
                            <span className="text-xs text-muted-foreground">
                              ({user.reportingManager.employeeCode})
                            </span>
                          </div>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/20 bg-amber-500/10 px-2 py-1 text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                            <AlertTriangle className="size-3 shrink-0" />
                            <span>Needs Approver</span>
                          </span>
                        )}
                      </td>

                      {/* Status */}
                      <td className="px-4 py-5">
                        <Badge
                          variant="outline"
                          className={cn(
                            "text-[10px] font-medium",
                            user.isActive && user.status === "ACTIVE"
                              ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20"
                              : user.status === "ON_LEAVE"
                                ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20"
                                : "bg-muted text-muted-foreground border-transparent"
                          )}
                        >
                          {user.status === "ACTIVE" && user.isActive
                            ? "Active"
                            : user.status === "ON_LEAVE"
                              ? "On Leave"
                              : user.status === "TERMINATED"
                                ? "Terminated"
                                : "Inactive"}
                        </Badge>
                      </td>

                      {/* Actions */}
                      <td className="sticky right-0 bg-card px-3 py-5 text-center whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => openEditModal(user)}
                            className="h-9 text-xs font-medium hover:bg-muted"
                          >
                            <Edit2 className="size-3.5 mr-1" />
                            <span>Edit</span>
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => { exitForm.reset({ exitDate: "" }); setConfirmTarget(user); }}
                            aria-label={user.isActive ? `Deactivate ${user.displayName}` : `Reactivate ${user.displayName}`}
                            title={
                              user.isActive
                                ? "Deactivate employee"
                                : "Reactivate employee"
                            }
                            className={cn(
                              "h-9 text-xs",
                              user.isActive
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
      {viewMode === "cards" && filteredUsers.length > 0 && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredUsers.map((user) => {
            const isSelected = selectedUserIds.includes(user.id);

            return (
              <div
                key={user.id}
                className={cn(
                  "group flex flex-col justify-between rounded-2xl border border-border bg-card p-5 shadow-xs transition hover:border-primary/40 hover:shadow-sm",
                  isSelected && "border-primary/50 bg-primary/5"
                )}
              >
                <div>
                  {/* Card Header */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <Checkbox
                        checked={isSelected}
                        onCheckedChange={() => toggleSelectUser(user.id)}
                        aria-label={`Select ${user.displayName}`}
                      />
                      <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10 font-mono text-sm font-bold text-primary ring-1 ring-inset ring-primary/20">
                        {initials(user.displayName) || "—"}
                      </div>
                      <div className="min-w-0">
                        <h4 className="text-sm font-semibold text-foreground group-hover:text-primary transition-colors truncate">
                          {user.displayName}
                        </h4>
                        <span className="font-mono text-[10px] text-muted-foreground uppercase tracking-wider block">
                          {user.employeeCode}
                        </span>
                      </div>
                    </div>
                    <Badge
                      variant="outline"
                      className={cn(
                        "text-[10px] shrink-0 font-medium",
                        user.isActive && user.status === "ACTIVE"
                          ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20"
                          : user.status === "ON_LEAVE"
                            ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20"
                            : "bg-muted text-muted-foreground border-transparent"
                      )}
                    >
                      {user.status === "ACTIVE" && user.isActive
                        ? "Active"
                        : user.status === "ON_LEAVE"
                          ? "On Leave"
                          : "Inactive"}
                    </Badge>
                  </div>

                  {/* Profile Details Strip */}
                  <div className="mt-4 space-y-2 text-xs">
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Building2 className="size-3.5 shrink-0" />
                      <span className="text-foreground font-medium truncate">
                        {user.department?.name || "No Department"}
                      </span>
                      {user.designation && (
                        <span className="text-muted-foreground truncate">
                          · {user.designation.name}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Mail className="size-3.5 shrink-0" />
                      <a
                        href={`mailto:${user.email}`}
                        className="text-muted-foreground hover:text-foreground hover:underline truncate"
                      >
                        {user.email}
                      </a>
                    </div>
                    {user.country && (
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <Globe2 className="size-3.5 shrink-0" />
                        <span>
                          {user.country.code} · {user.country.name}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Reporting Manager Callout */}
                  <div className="mt-4 rounded-xl border border-border/60 bg-muted/20 p-2.5">
                    <span className="font-mono text-[9px] uppercase tracking-wider text-muted-foreground block mb-1">
                      Reporting Approver
                    </span>
                    {user.reportingManager ? (
                      <div className="flex items-center gap-2 text-xs">
                        <ShieldCheck className="size-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        <span className="font-medium text-foreground truncate">
                          {user.reportingManager.displayName}
                        </span>
                        <span className="font-mono text-[10px] text-muted-foreground">
                          ({user.reportingManager.employeeCode})
                        </span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5 text-xs text-amber-600 dark:text-amber-400 font-semibold">
                        <AlertTriangle className="size-3.5 shrink-0" />
                        <span>Unassigned · Needs Approver</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Footer Actions */}
                <div className="mt-5 flex items-center justify-between pt-3 border-t border-border/60">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => openEditModal(user)}
                    className="h-8 text-xs font-medium gap-1.5 flex-1 mr-2"
                  >
                    <Edit2 className="size-3 text-muted-foreground" />
                    <span>Edit Profile</span>
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => { exitForm.reset({ exitDate: "" }); setConfirmTarget(user); }}
                    title={user.isActive ? "Deactivate employee" : "Reactivate employee"}
                    className={cn(
                      "h-8 text-xs px-2.5",
                      user.isActive
                        ? "text-destructive hover:bg-destructive/10"
                        : "text-emerald-600 hover:bg-emerald-500/10"
                    )}
                  >
                    <Power className="size-3.5" />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ─── Universal Add / Edit Employee Modal ─── */}
      <Dialog
        open={isModalOpen}
        onOpenChange={(open) => !isPending && setIsModalOpen(open)}
      >
        <DialogContent className="w-[calc(100%-2rem)] sm:max-w-2xl max-h-[88dvh] overflow-y-auto overflow-x-hidden p-6 sm:p-7">
          <DialogHeader className="text-left space-y-1.5">
            <div className="flex items-center gap-2">
              <div className="flex size-7 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <UserCheck className="size-4" />
              </div>
              <DialogTitle className="font-display text-lg font-semibold tracking-tight">
                {editUserId ? "Edit Employee Profile" : "Add New Employee"}
              </DialogTitle>
            </div>
            <DialogDescription className="text-xs text-muted-foreground leading-relaxed">
              Maintain workforce profile, departmental alignment, statutory country
              assignment, and timesheet reporting manager relationships.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmitForm} className="mt-5 space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {/* Employee Code */}
              <div className="space-y-1.5">
                <Label htmlFor="employeeCode" className="text-xs font-medium">
                  Employee Code <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="employeeCode"
                  value={formData.employeeCode}
                  onChange={(e) =>
                    setFormData({ ...formData, employeeCode: e.target.value.toUpperCase() })
                  }
                  placeholder="e.g. EMP-104"
                  required
                  disabled={isPending}
                  className="h-9 text-xs font-mono"
                />
              </div>

              {/* Work Email */}
              <div className="space-y-1.5">
                <Label htmlFor="email" className="text-xs font-medium">
                  Work Email <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="email"
                  type="email"
                  value={formData.email}
                  onChange={(e) =>
                    setFormData({ ...formData, email: e.target.value })
                  }
                  placeholder="name@company.com"
                  required
                  disabled={isPending}
                  className="h-9 text-xs"
                />
              </div>

              {/* First Name */}
              <div className="space-y-1.5">
                <Label htmlFor="firstName" className="text-xs font-medium">
                  First Name <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="firstName"
                  value={formData.firstName}
                  onChange={(e) => {
                    const fn = e.target.value;
                    setFormData({
                      ...formData,
                      firstName: fn,
                      displayName: formData.displayName || `${fn} ${formData.lastName}`.trim(),
                    });
                  }}
                  required
                  disabled={isPending}
                  className="h-9 text-xs"
                />
              </div>

              {/* Last Name */}
              <div className="space-y-1.5">
                <Label htmlFor="lastName" className="text-xs font-medium">
                  Last Name <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="lastName"
                  value={formData.lastName}
                  onChange={(e) => {
                    const ln = e.target.value;
                    setFormData({
                      ...formData,
                      lastName: ln,
                      displayName: `${formData.firstName} ${ln}`.trim(),
                    });
                  }}
                  required
                  disabled={isPending}
                  className="h-9 text-xs"
                />
              </div>

              {/* Display Name */}
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="displayName" className="text-xs font-medium">
                  Full Display Name <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="displayName"
                  value={formData.displayName}
                  onChange={(e) =>
                    setFormData({ ...formData, displayName: e.target.value })
                  }
                  placeholder="e.g. Gowtham Prabhakaran"
                  required
                  disabled={isPending}
                  className="h-9 text-xs"
                />
              </div>

              {/* Phone */}
              <div className="space-y-1.5">
                <Label htmlFor="phone" className="text-xs font-medium">
                  Phone Number (Optional)
                </Label>
                <Input
                  id="phone"
                  value={formData.phone}
                  onChange={(e) =>
                    setFormData({ ...formData, phone: e.target.value })
                  }
                  placeholder="+1 (555) 000-0000"
                  disabled={isPending}
                  className="h-9 text-xs"
                />
              </div>

              {/* Operating Country */}
              <div className="space-y-1.5">
                <Label htmlFor="countryId" className="text-xs font-medium">
                  Country Policy <span className="text-destructive">*</span>
                </Label>
                <select
                  id="countryId"
                  value={formData.countryId}
                  onChange={(e) =>
                    setFormData({ ...formData, countryId: e.target.value })
                  }
                  disabled={isPending}
                  className="h-9 w-full rounded-md border border-input bg-background px-3 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                >
                  {countries.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.code})
                    </option>
                  ))}
                </select>
              </div>

              {/* Department */}
              <div className="space-y-1.5">
                <Label htmlFor="departmentId" className="text-xs font-medium">
                  Department <span className="text-destructive">*</span>
                </Label>
                <select
                  id="departmentId"
                  value={formData.departmentId}
                  onChange={(e) =>
                    setFormData({ ...formData, departmentId: e.target.value })
                  }
                  disabled={isPending}
                  className="h-9 w-full rounded-md border border-input bg-background px-3 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                >
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({d.code})
                    </option>
                  ))}
                </select>
              </div>

              {/* Designation */}
              <div className="space-y-1.5">
                <Label htmlFor="designationId" className="text-xs font-medium">
                  Designation <span className="text-destructive">*</span>
                </Label>
                <select
                  id="designationId"
                  value={formData.designationId}
                  onChange={(e) =>
                    setFormData({ ...formData, designationId: e.target.value })
                  }
                  disabled={isPending}
                  className="h-9 w-full rounded-md border border-input bg-background px-3 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                >
                  {designations.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} (L{d.level})
                    </option>
                  ))}
                </select>
              </div>

              {/* Reporting Manager */}
              <div className="space-y-1.5 sm:col-span-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="managerId" className="text-xs font-medium">
                    Reporting Manager / Approver
                  </Label>
                  <span className="text-[10px] text-muted-foreground">
                    Approves timesheets &amp; leave requests
                  </span>
                </div>
                <SearchableSelect
                  id="managerId"
                  value={formData.managerId}
                  onChange={(managerId) =>
                    setFormData((current) => ({ ...current, managerId }))
                  }
                  disabled={isPending}
                  className="[&>button]:min-h-9"
                  dropdownClassName="min-w-0"
                  placeholder="Select reporting manager"
                  searchPlaceholder="Search name, employee code, or email..."
                  emptyMessage="No matching reporting managers."
                  options={[
                    { value: "", label: "(None / Unassigned)" },
                    ...users
                      .filter((user) => user.id !== editUserId && user.isActive)
                      .map((manager) => ({
                        value: manager.id,
                        label: manager.displayName,
                        subLabel: `${manager.employeeCode} · ${manager.email}`,
                      })),
                  ]}
                />
              </div>

              {/* Employment Type */}
              <div className="space-y-1.5">
                <Label htmlFor="employmentType" className="text-xs font-medium">
                  Employment Type
                </Label>
                <select
                  id="employmentType"
                  value={formData.employmentType}
                  onChange={(e) =>
                    setFormData({ ...formData, employmentType: e.target.value })
                  }
                  disabled={isPending}
                  className="h-9 w-full rounded-md border border-input bg-background px-3 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                >
                  <option value="FULL_TIME">Full Time</option>
                  <option value="PART_TIME">Part Time</option>
                  <option value="CONTRACT">Contract</option>
                  <option value="INTERN">Intern</option>
                </select>
              </div>

              {/* Employee Status */}
              <div className="space-y-1.5">
                <Label htmlFor="status" className="text-xs font-medium">
                  Operational Status
                </Label>
                <select
                  id="status"
                  value={formData.status}
                  onChange={(e) =>
                    setFormData({ ...formData, status: e.target.value })
                  }
                  disabled={isPending}
                  className="h-9 w-full rounded-md border border-input bg-background px-3 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                >
                  <option value="ACTIVE">Active</option>
                  <option value="ON_LEAVE">On Leave</option>
                  <option value="INACTIVE">Inactive</option>
                  <option value="TERMINATED">Terminated</option>
                </select>
              </div>

              {/* Joining Date */}
              <div className="space-y-1.5">
                <Label htmlFor="joiningDate" className="text-xs font-medium">
                  Joining Date <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="joiningDate"
                  type="date"
                  value={formData.joiningDate}
                  onChange={(e) =>
                    setFormData({ ...formData, joiningDate: e.target.value })
                  }
                  required
                  disabled={isPending}
                  className="h-9 text-xs"
                />
              </div>

              {/* Exit Date */}
              <div className="space-y-1.5">
                <Label htmlFor="exitDate" className="text-xs font-medium">
                  Exit Date (Optional)
                </Label>
                <Input
                  id="exitDate"
                  type="date"
                  value={formData.exitDate}
                  onChange={(e) =>
                    setFormData({ ...formData, exitDate: e.target.value })
                  }
                  disabled={isPending}
                  className="h-9 text-xs"
                />
              </div>
            </div>

            {/* Active Switcher */}
            <div className="rounded-xl border border-border/80 bg-muted/20 p-3.5 mt-2">
              <label className="flex items-start gap-3 cursor-pointer select-none">
                <Checkbox
                  checked={formData.isActive}
                  onCheckedChange={(checked) =>
                    setFormData({ ...formData, isActive: Boolean(checked) })
                  }
                  disabled={isPending}
                  className="mt-0.5"
                />
                <div className="space-y-0.5">
                  <span className="text-xs font-semibold text-foreground block">
                    Active for Timesheets &amp; Project Allocations
                  </span>
                  <p className="text-[11px] text-muted-foreground leading-normal">
                    When active, this employee can submit weekly timesheets, be
                    staffed to project delivery lines, and log billable hours.
                  </p>
                </div>
              </label>
            </div>

            <div className="rounded-xl border border-border/80 bg-muted/20 p-3.5 mt-2">
              <label className="flex items-start gap-3 cursor-pointer select-none">
                <Checkbox
                  checked={formData.canManageProjects}
                  onCheckedChange={(checked) =>
                    setFormData({ ...formData, canManageProjects: Boolean(checked) })
                  }
                  disabled={isPending}
                  className="mt-0.5"
                />
                <div className="space-y-0.5">
                  <span className="text-xs font-semibold text-foreground block">
                    Can Manage Projects
                  </span>
                  <p className="text-[11px] text-muted-foreground leading-normal">
                    Can be chosen as a Project Manager or Delivery Manager.
                    Turning this off does not remove them from current projects.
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
                  {editUserId
                    ? isPending
                      ? "Saving…"
                      : "Save Employee Profile"
                    : isPending
                      ? "Creating…"
                      : "Create Employee"}
                </span>
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ─── Bulk Assign Reporting Manager Modal ─── */}
      <Dialog
        open={isBulkModalOpen}
        onOpenChange={(open) => !isPending && setIsBulkModalOpen(open)}
      >
        <DialogContent className="w-[calc(100%-2rem)] sm:max-w-md p-6">
          <DialogHeader className="text-left space-y-2">
            <div className="flex items-center gap-2">
              <div className="flex size-8 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <Users2 className="size-4" />
              </div>
              <DialogTitle className="font-display text-base font-semibold tracking-tight">
                Bulk Assign Reporting Manager
              </DialogTitle>
            </div>
            <DialogDescription className="text-xs text-muted-foreground leading-relaxed">
              Assign or update the timesheet approver for the{" "}
              <strong className="text-foreground">{selectedUserIds.length}</strong>{" "}
              selected employees.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="bulkManagerSelect" className="text-xs font-medium">
                New Reporting Manager
              </Label>
              <select
                id="bulkManagerSelect"
                value={bulkManagerId}
                onChange={(e) => setBulkManagerId(e.target.value)}
                disabled={isPending}
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
              >
                <option value="">(None / Remove Approver)</option>
                {users
                  .filter((u) => u.isActive)
                  .map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.displayName} ({m.employeeCode}) — {m.email}
                    </option>
                  ))}
              </select>
            </div>
          </div>

          <DialogFooter className="mx-0 mb-0 mt-6 p-0 bg-transparent border-t border-border pt-4 w-full flex items-center justify-end gap-2.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsBulkModalOpen(false)}
              disabled={isPending}
              className="h-9 text-xs"
            >
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={handleBulkManagerSubmit}
              disabled={isPending}
              className="h-9 text-xs font-semibold gap-1.5"
            >
              {isPending && <Loader2 className="size-3.5 animate-spin" />}
              <span>
                {isPending
                  ? "Reassigning…"
                  : `Assign to ${selectedUserIds.length} Employees`}
              </span>
            </Button>
          </DialogFooter>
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
                  ? `Deactivate ${confirmTarget?.displayName}?`
                  : `Reactivate ${confirmTarget?.displayName}?`}
              </DialogTitle>
            </div>
            <DialogDescription className="text-xs text-muted-foreground leading-relaxed">
              {confirmTarget?.isActive ? (
                <>
                  Deactivating{" "}
                  <strong className="text-foreground">
                    {confirmTarget?.displayName}
                  </strong>{" "}
                  will prevent them from logging in, submitting new timesheets, or
                  being staffed on new project delivery lines. Historical timesheets
                  and audit trails will remain permanently preserved.
                </>
              ) : (
                <>
                  Reactivating{" "}
                  <strong className="text-foreground">
                    {confirmTarget?.displayName}
                  </strong>{" "}
                  will restore login access and allow Delivery Managers to assign
                  them to active project allocations.
                </>
              )}
            </DialogDescription>
          </DialogHeader>

          {confirmTarget?.isActive && (
            <form id="employee-deactivation" className="mt-4 space-y-2" onSubmit={exitForm.handleSubmit(({ exitDate }) => handleToggleStatus(confirmTarget, exitDate))}>
              <Label htmlFor="deactivation-exit-date">Exit date <span aria-hidden="true">*</span></Label>
              <Input id="deactivation-exit-date" type="date" required
                min={confirmTarget.joiningDate.slice(0, 10)} disabled={isPending}
                className="dark:[color-scheme:dark]"
                aria-invalid={!!exitForm.formState.errors.exitDate}
                aria-describedby="deactivation-date-help deactivation-date-error"
                {...exitForm.register("exitDate")}
              />
              <p id="deactivation-date-help" className="text-xs text-muted-foreground">Choose the employee&apos;s last working date. Access is deactivated immediately when you confirm.</p>
              <p id="deactivation-date-error" role="alert" className="text-sm text-destructive">{exitForm.formState.errors.exitDate?.message}</p>
            </form>
          )}
          {exitForm.formState.errors.root && <p role="alert" className="mt-3 text-sm text-destructive">{exitForm.formState.errors.root.message}</p>}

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
              type={confirmTarget?.isActive ? "submit" : "button"}
              form={confirmTarget?.isActive ? "employee-deactivation" : undefined}
              variant={confirmTarget?.isActive ? "destructive" : "default"}
              size="sm"
              disabled={isPending}
              onClick={() => { if (confirmTarget && !confirmTarget.isActive) handleToggleStatus(confirmTarget); }}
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

