"use client";

import React, { useState, useTransition } from "react";
import { upsertBillingRate, toggleBillingRateStatus } from "../actions/finance";
import {
  Coins,
  Plus,
  Edit2,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Calendar,
  Layers,
  Building,
  DollarSign,
  Search,
  Check,
  X,
  ShieldAlert,
} from "lucide-react";

interface BillingRateItem {
  id: string;
  projectId: string;
  projectName: string;
  projectCode: string;
  clientName: string;
  userId: string | null;
  userName: string | null;
  userEmail: string | null;
  projectRoleId: string | null;
  projectRoleName: string | null;
  currencyId: string;
  currencyCode: string;
  currencySymbol: string;
  hourlyRate: number;
  effectiveFrom: string;
  effectiveTo: string | null;
  isActive: boolean;
}

interface ProjectOption {
  id: string;
  name: string;
  projectCode: string;
  client?: { name: string };
}

interface ProjectRoleOption {
  id: string;
  name: string;
}

interface ProjectMemberOption {
  id: string;
  projectId: string;
  userId: string;
  userName: string;
  userEmail: string;
  projectRoleId: string;
  projectRoleName: string;
}

interface CurrencyOption {
  id: string;
  code: string;
  name: string;
  symbol: string;
}

interface BillingRatesClientProps {
  initialRates: BillingRateItem[];
  projects: ProjectOption[];
  projectRoles: ProjectRoleOption[];
  projectMembers: ProjectMemberOption[];
  currencies: CurrencyOption[];
}

const inputClass =
  "w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 transition";

const fieldLabel =
  "mb-1 block text-[10px] font-bold uppercase tracking-wider text-muted-foreground";

export default function BillingRatesClient({
  initialRates,
  projects,
  projectRoles,
  projectMembers,
  currencies,
}: BillingRatesClientProps) {
  const [rates, setRates] = useState<BillingRateItem[]>(initialRates);
  const [searchTerm, setSearchTerm] = useState("");
  const [projectFilter, setProjectFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [isPending, startTransition] = useTransition();

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [rateType, setRateType] = useState<"EMPLOYEE" | "ROLE">("EMPLOYEE");
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const [formData, setFormData] = useState({
    projectId: projects[0]?.id || "",
    userId: "",
    projectRoleId: "",
    currencyId: currencies[0]?.id || "",
    hourlyRate: "",
    effectiveFrom: new Date().toISOString().split("T")[0],
    effectiveTo: "",
    isActive: true,
  });

  // Current project's team members
  const currentProjectMembers = projectMembers.filter(
    (m) => m.projectId === formData.projectId
  );

  const filteredRates = rates.filter((r) => {
    const matchesSearch =
      r.projectName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      r.clientName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (r.userName && r.userName.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (r.projectRoleName && r.projectRoleName.toLowerCase().includes(searchTerm.toLowerCase())) ||
      r.projectCode.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesProject =
      projectFilter === "ALL" || r.projectId === projectFilter;

    const matchesStatus =
      statusFilter === "ALL" ||
      (statusFilter === "ACTIVE" && r.isActive) ||
      (statusFilter === "INACTIVE" && !r.isActive);

    return matchesSearch && matchesProject && matchesStatus;
  });

  const openAddModal = () => {
    setEditId(null);
    const firstProjId = projects[0]?.id || "";
    const firstProjMembers = projectMembers.filter((m) => m.projectId === firstProjId);
    setRateType("EMPLOYEE");
    setFormData({
      projectId: firstProjId,
      userId: firstProjMembers[0]?.userId || "",
      projectRoleId: projectRoles[0]?.id || "",
      currencyId: currencies[0]?.id || "",
      hourlyRate: "",
      effectiveFrom: new Date().toISOString().split("T")[0],
      effectiveTo: "",
      isActive: true,
    });
    setErrorMsg("");
    setSuccessMsg("");
    setIsModalOpen(true);
  };

  const openEditModal = (rate: BillingRateItem) => {
    setEditId(rate.id);
    const isEmp = !!rate.userId;
    setRateType(isEmp ? "EMPLOYEE" : "ROLE");
    setFormData({
      projectId: rate.projectId,
      userId: rate.userId || "",
      projectRoleId: rate.projectRoleId || projectRoles[0]?.id || "",
      currencyId: rate.currencyId,
      hourlyRate: String(rate.hourlyRate),
      effectiveFrom: rate.effectiveFrom,
      effectiveTo: rate.effectiveTo || "",
      isActive: rate.isActive,
    });
    setErrorMsg("");
    setSuccessMsg("");
    setIsModalOpen(true);
  };

  const handleToggleStatus = (rate: BillingRateItem) => {
    startTransition(async () => {
      const res = await toggleBillingRateStatus(rate.id, !rate.isActive);
      if (res.success) {
        setRates((prev) =>
          prev.map((r) =>
            r.id === rate.id ? { ...r, isActive: !r.isActive } : r
          )
        );
      }
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");

    const parsedRate = parseFloat(formData.hourlyRate);
    if (isNaN(parsedRate) || parsedRate <= 0) {
      setErrorMsg("Please enter a valid positive billing rate.");
      return;
    }

    if (!formData.projectId) {
      setErrorMsg("Please select a project.");
      return;
    }

    if (rateType === "EMPLOYEE" && !formData.userId) {
      setErrorMsg("Please select an employee in this project.");
      return;
    }

    if (rateType === "ROLE" && !formData.projectRoleId) {
      setErrorMsg("Please select a project role.");
      return;
    }

    if (!formData.effectiveFrom) {
      setErrorMsg("Effective start date is required.");
      return;
    }

    if (formData.effectiveTo && formData.effectiveTo < formData.effectiveFrom) {
      setErrorMsg("End date cannot be prior to Start date.");
      return;
    }

    startTransition(async () => {
      const res = await upsertBillingRate({
        id: editId || undefined,
        projectId: formData.projectId,
        userId: rateType === "EMPLOYEE" ? formData.userId : null,
        projectRoleId: rateType === "ROLE" ? formData.projectRoleId : null,
        currencyId: formData.currencyId,
        hourlyRate: parsedRate,
        effectiveFrom: formData.effectiveFrom,
        effectiveTo: formData.effectiveTo || null,
        isActive: formData.isActive,
      });

      if (res.success) {
        setSuccessMsg(editId ? "Rate card updated successfully." : "New rate card created.");
        setTimeout(() => {
          setIsModalOpen(false);
          window.location.reload();
        }, 800);
      } else {
        setErrorMsg(res.error || "Failed to save rate card.");
      }
    });
  };

  return (
    <div className="space-y-6">
      {/* Search & Filter Bar */}
      <div className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-4 shadow-sm lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative max-w-sm flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search project, client, or role..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full rounded-lg border border-input bg-background py-2 pl-10 pr-4 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 transition"
            />
          </div>

          <select
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            className="rounded-lg border border-input bg-background px-3 py-2 text-xs font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 transition"
          >
            <option value="ALL">All Projects</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.projectCode} - {p.name}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-input bg-background px-3 py-2 text-xs font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 transition"
          >
            <option value="ALL">All Status</option>
            <option value="ACTIVE">Active Only</option>
            <option value="INACTIVE">Inactive Only</option>
          </select>
        </div>

        <button
          onClick={openAddModal}
          className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-sm transition hover:bg-primary/90"
        >
          <Plus className="size-4" /> Add Rate Card
        </button>
      </div>

      {/* Rates Table */}
      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <div className="border-b border-border p-5">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-foreground">
              Configured Project Billing Rates
            </h3>
            <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary">
              {filteredRates.length} {filteredRates.length === 1 ? "Rate" : "Rates"}
            </span>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            Defines the hourly billing rate applied to timesheets matching the project, employee, and active calendar boundaries.
          </p>
        </div>

        {filteredRates.length === 0 ? (
          <div className="py-14 text-center">
            <Coins className="mx-auto size-8 text-muted-foreground/40" />
            <p className="mt-3 text-sm font-medium text-muted-foreground">
              No billing rates found.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-foreground">
              <thead className="border-b border-border bg-muted/40 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="p-4">Project & Client</th>
                  <th className="p-4">Rate Target (Employee / Role)</th>
                  <th className="p-4">Hourly Rate</th>
                  <th className="p-4">Effective Period</th>
                  <th className="p-4">Status</th>
                  <th className="p-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border font-sans">
                {filteredRates.map((rate) => {
                  const isEffectiveNow =
                    new Date(rate.effectiveFrom) <= new Date() &&
                    (!rate.effectiveTo || new Date(rate.effectiveTo) >= new Date());

                  return (
                    <tr key={rate.id} className="transition hover:bg-muted/30">
                      <td className="p-4">
                        <div className="font-semibold text-foreground">
                          {rate.projectName}
                        </div>
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          <span className="font-mono text-[11px] font-semibold text-primary">
                            {rate.projectCode}
                          </span>
                          <span>•</span>
                          <span>{rate.clientName}</span>
                        </div>
                      </td>

                      <td className="p-4">
                        {rate.userName ? (
                          <div>
                            <span className="inline-flex items-center gap-1.5 rounded-md border border-primary/20 bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">
                              {rate.userName}
                            </span>
                            {rate.userEmail && (
                              <div className="mt-0.5 text-[11px] text-muted-foreground">
                                {rate.userEmail}
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 rounded-md border border-border bg-muted/40 px-2 py-0.5 text-xs font-medium text-foreground">
                            <Layers className="size-3 text-muted-foreground" />
                            {rate.projectRoleName || "Project Role (Fallback)"}
                          </span>
                        )}
                      </td>

                      <td className="p-4">
                        <div className="text-base font-bold text-foreground">
                          {rate.currencySymbol || rate.currencyCode}
                          {rate.hourlyRate.toLocaleString()}{" "}
                          <span className="text-xs font-normal text-muted-foreground">
                            / hr
                          </span>
                        </div>
                        <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
                          {rate.currencyCode}
                        </span>
                      </td>

                      <td className="p-4">
                        <div className="flex items-center gap-1.5 text-xs font-medium text-foreground">
                          <Calendar className="size-3.5 text-muted-foreground" />
                          <span>
                            {new Date(rate.effectiveFrom).toLocaleDateString()}
                          </span>
                          <span className="text-muted-foreground">→</span>
                          <span>
                            {rate.effectiveTo
                              ? new Date(rate.effectiveTo).toLocaleDateString()
                              : "Ongoing"}
                          </span>
                        </div>
                        {isEffectiveNow && rate.isActive && (
                          <span className="mt-1 inline-block rounded bg-emerald-500/10 px-1.5 py-0.2 text-[9px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                            Currently Active Period
                          </span>
                        )}
                      </td>

                      <td className="p-4">
                        <button
                          onClick={() => handleToggleStatus(rate)}
                          disabled={isPending}
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wider transition ${
                            rate.isActive
                              ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/25"
                              : "bg-muted text-muted-foreground hover:bg-muted/80"
                          }`}
                        >
                          <span
                            className={`size-1.5 rounded-full ${
                              rate.isActive ? "bg-emerald-500" : "bg-muted-foreground"
                            }`}
                          />
                          {rate.isActive ? "Active" : "Inactive"}
                        </button>
                      </td>

                      <td className="p-4 text-right">
                        <button
                          onClick={() => openEditModal(rate)}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-border bg-muted/40 px-2.5 py-1 text-xs font-semibold text-foreground transition hover:bg-muted"
                        >
                          <Edit2 className="size-3.5" /> Edit
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* CRUD MODAL */}
      {isModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          onClick={() => !isPending && setIsModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={editId ? "Edit rate card" : "Create rate card"}
            onClick={(e) => e.stopPropagation()}
            className="wp-rise w-full max-w-lg overflow-hidden rounded-2xl border border-border bg-card p-6 shadow-2xl"
          >
            <div className="mb-5 flex items-center justify-between border-b border-border pb-3">
              <div>
                <h2 className="text-lg font-bold text-foreground">
                  {editId ? "Edit Billing Rate Card" : "New Billing Rate Card"}
                </h2>
                <p className="text-xs text-muted-foreground">
                  Configure employee-specific or role-based rates for project hours.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="cursor-pointer rounded-lg p-1 text-muted-foreground transition hover:bg-muted hover:text-foreground"
              >
                <X className="size-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className={fieldLabel}>Project *</label>
                <select
                  value={formData.projectId}
                  onChange={(e) => {
                    const newProjId = e.target.value;
                    const members = projectMembers.filter((m) => m.projectId === newProjId);
                    setFormData({
                      ...formData,
                      projectId: newProjId,
                      userId: members[0]?.userId || "",
                    });
                  }}
                  className={inputClass}
                >
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.projectCode} - {p.name} ({p.client?.name})
                    </option>
                  ))}
                </select>
              </div>

              {/* Rate Target Selector: Specific Employee vs Project Role */}
              <div>
                <label className={fieldLabel}>Rate Target *</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setRateType("EMPLOYEE");
                      if (!formData.userId && currentProjectMembers.length > 0) {
                        setFormData({ ...formData, userId: currentProjectMembers[0].userId });
                      }
                    }}
                    className={`rounded-lg border py-2 text-xs font-semibold transition ${
                      rateType === "EMPLOYEE"
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border bg-background text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    Specific Employee
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRateType("ROLE");
                      if (!formData.projectRoleId && projectRoles.length > 0) {
                        setFormData({ ...formData, projectRoleId: projectRoles[0].id });
                      }
                    }}
                    className={`rounded-lg border py-2 text-xs font-semibold transition ${
                      rateType === "ROLE"
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border bg-background text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    Project Role (Fallback)
                  </button>
                </div>
              </div>

              {rateType === "EMPLOYEE" ? (
                <div>
                  <label className={fieldLabel}>Employee in Project *</label>
                  {currentProjectMembers.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-border bg-muted/30 p-3 text-xs text-muted-foreground">
                      No team members assigned to this project yet. Please assign team members to the project or configure a role rate.
                    </div>
                  ) : (
                    <select
                      value={formData.userId}
                      onChange={(e) =>
                        setFormData({ ...formData, userId: e.target.value })
                      }
                      className={inputClass}
                      required
                    >
                      <option value="" disabled>Select an employee</option>
                      {currentProjectMembers.map((m) => (
                        <option key={m.userId} value={m.userId}>
                          {m.userName} ({m.projectRoleName})
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              ) : (
                <div>
                  <label className={fieldLabel}>Project Role *</label>
                  <select
                    value={formData.projectRoleId}
                    onChange={(e) =>
                      setFormData({ ...formData, projectRoleId: e.target.value })
                    }
                    className={inputClass}
                    required
                  >
                    <option value="" disabled>Select a project role</option>
                    {projectRoles.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className={fieldLabel}>Currency *</label>
                  <select
                    value={formData.currencyId}
                    onChange={(e) =>
                      setFormData({ ...formData, currencyId: e.target.value })
                    }
                    className={inputClass}
                  >
                    {currencies.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.code} ({c.symbol}) - {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className={fieldLabel}>Hourly Rate *</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="e.g. 1500.00"
                    value={formData.hourlyRate}
                    onChange={(e) =>
                      setFormData({ ...formData, hourlyRate: e.target.value })
                    }
                    className={inputClass}
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className={fieldLabel}>Effective Start Date *</label>
                  <input
                    type="date"
                    value={formData.effectiveFrom}
                    onChange={(e) =>
                      setFormData({ ...formData, effectiveFrom: e.target.value })
                    }
                    className={inputClass}
                    required
                  />
                </div>

                <div>
                  <label className={fieldLabel}>Effective End Date (Optional)</label>
                  <input
                    type="date"
                    value={formData.effectiveTo}
                    onChange={(e) =>
                      setFormData({ ...formData, effectiveTo: e.target.value })
                    }
                    className={inputClass}
                  />
                  <span className="mt-1 block text-[10px] text-muted-foreground">
                    Leave blank for open-ended / ongoing rate.
                  </span>
                </div>
              </div>

              <div>
                <label className="flex cursor-pointer items-center gap-2 pt-2 text-xs font-semibold text-foreground">
                  <input
                    type="checkbox"
                    checked={formData.isActive}
                    onChange={(e) =>
                      setFormData({ ...formData, isActive: e.target.checked })
                    }
                    className="size-4 rounded border-input accent-primary"
                  />
                  <span>Active Rate Card</span>
                </label>
              </div>

              {errorMsg && (
                <div
                  role="alert"
                  className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive"
                >
                  {errorMsg}
                </div>
              )}
              {successMsg && (
                <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-3 py-2 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                  {successMsg}
                </div>
              )}

              <div className="mt-5 flex justify-end gap-2 border-t border-border pt-3">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  disabled={isPending}
                  className="cursor-pointer rounded-lg border border-border px-3.5 py-1.5 text-xs font-semibold text-muted-foreground transition hover:bg-muted hover:text-foreground disabled:opacity-60"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-primary px-4 py-1.5 text-xs font-bold text-primary-foreground transition hover:bg-primary/90 disabled:opacity-60"
                >
                  {isPending && <Loader2 className="size-3.5 animate-spin" />}
                  {editId ? "Update Rate" : "Create Rate"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
