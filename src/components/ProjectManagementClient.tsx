"use client";

import React, { useState, useTransition } from "react";
import { upsertProject } from "../actions/admin";
import {
  Plus,
  Edit2,
  X,
  Loader2,
  Search,
  Calendar,
  User,
  FolderKanban,
} from "lucide-react";

interface ProjectManagementClientProps {
  initialProjects: any[];
  clients: any[];
  users: any[];
  projectRoles: any[];
}

const inputClass =
  "w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 transition";

const smInputClass =
  "w-full rounded-lg border border-input bg-background px-2.5 py-1.5 text-xs text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 transition";

const fieldLabel =
  "mb-1 block text-[10px] font-bold uppercase tracking-wider text-muted-foreground";

const subLabel = "mb-1 block text-[9px] font-bold uppercase text-muted-foreground";

export default function ProjectManagementClient({
  initialProjects,
  clients,
  users,
  projectRoles,
}: ProjectManagementClientProps) {
  const [projects] = useState(initialProjects);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [clientFilter, setClientFilter] = useState("ALL");
  const [isPending, startTransition] = useTransition();

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const [editProjectId, setEditProjectId] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    projectCode: "",
    name: "",
    description: "",
    clientId: clients[0]?.id || "",
    deliveryManagerId: users[0]?.id || "",
    billingModel: "TIME_AND_MATERIAL",
    startDate: new Date().toISOString().split("T")[0],
    endDate: "",
    status: "ACTIVE",
    isActive: true,
    members: [] as any[],
    activities: [] as any[],
  });

  const filteredProjects = projects.filter((p) => {
    const matchesSearch =
      p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.projectCode.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesStatus = statusFilter === "ALL" || p.status === statusFilter;
    const matchesClient = clientFilter === "ALL" || p.clientId === clientFilter;

    return matchesSearch && matchesStatus && matchesClient;
  });

  const openAddModal = () => {
    setEditProjectId(null);
    setFormData({
      projectCode: "",
      name: "",
      description: "",
      clientId: clients[0]?.id || "",
      deliveryManagerId: users[0]?.id || "",
      billingModel: "TIME_AND_MATERIAL",
      startDate: new Date().toISOString().split("T")[0],
      endDate: "",
      status: "ACTIVE",
      isActive: true,
      members: [],
      activities: [],
    });
    setErrorMsg("");
    setSuccessMsg("");
    setIsModalOpen(true);
  };

  const openEditModal = (proj: any) => {
    setEditProjectId(proj.id);
    setFormData({
      projectCode: proj.projectCode,
      name: proj.name,
      description: proj.description || "",
      clientId: proj.clientId,
      deliveryManagerId: proj.deliveryManagerId,
      billingModel: proj.billingModel,
      startDate: new Date(proj.startDate).toISOString().split("T")[0],
      endDate: proj.endDate
        ? new Date(proj.endDate).toISOString().split("T")[0]
        : "",
      status: proj.status,
      isActive: proj.isActive,
      members:
        proj.members?.map((m: any) => ({
          id: m.id,
          userId: m.userId,
          projectRoleId: m.projectRoleId,
          startDate: new Date(m.startDate).toISOString().split("T")[0],
          endDate: m.endDate
            ? new Date(m.endDate).toISOString().split("T")[0]
            : "",
          isActive: m.isActive,
        })) || [],
      activities:
        proj.projectActivities?.map((a: any) => ({
          id: a.id,
          name: a.name,
          billingType: a.billingType,
          description: a.description || "",
          isActive: a.isActive,
        })) || [],
    });
    setErrorMsg("");
    setSuccessMsg("");
    setIsModalOpen(true);
  };

  const handleAddActivity = () => {
    setFormData((prev) => ({
      ...prev,
      activities: [
        ...prev.activities,
        { name: "", billingType: "BILLABLE", description: "", isActive: true },
      ],
    }));
  };

  const handleRemoveActivity = (index: number) => {
    setFormData((prev) => ({
      ...prev,
      activities: prev.activities.filter((_, idx) => idx !== index),
    }));
  };

  const handleActivityChange = (index: number, field: string, value: any) => {
    setFormData((prev) => ({
      ...prev,
      activities: prev.activities.map((a, idx) =>
        idx === index ? { ...a, [field]: value } : a
      ),
    }));
  };

  const handleAddMember = () => {
    setFormData((prev) => ({
      ...prev,
      members: [
        ...prev.members,
        {
          userId: users[0]?.id || "",
          projectRoleId: projectRoles[0]?.id || "",
          startDate: prev.startDate,
          endDate: prev.endDate,
          isActive: true,
        },
      ],
    }));
  };

  const handleRemoveMember = (index: number) => {
    setFormData((prev) => ({
      ...prev,
      members: prev.members.filter((_, idx) => idx !== index),
    }));
  };

  const handleMemberChange = (index: number, field: string, value: any) => {
    setFormData((prev) => ({
      ...prev,
      members: prev.members.map((m, idx) =>
        idx === index ? { ...m, [field]: value } : m
      ),
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");

    if (!formData.projectCode || !formData.name) {
      setErrorMsg("Project code and name are required.");
      return;
    }

    const userIds = formData.members.map((m) => m.userId);
    const hasDuplicates = userIds.some((id, idx) => userIds.indexOf(id) !== idx);
    if (hasDuplicates) {
      setErrorMsg("An employee cannot be allocated twice to the same project.");
      return;
    }

    startTransition(async () => {
      const res = await upsertProject({
        id: editProjectId || undefined,
        ...formData,
        endDate: formData.endDate || undefined,
        members: formData.members.map((m) => ({
          ...m,
          endDate: m.endDate || undefined,
        })),
        activities: formData.activities,
      });

      if (res.success) {
        setSuccessMsg(
          editProjectId ? "Project updated." : "Project created."
        );
        setTimeout(() => {
          setIsModalOpen(false);
          window.location.reload();
        }, 900);
      } else {
        setErrorMsg(res.error || "Failed to save project.");
      }
    });
  };

  return (
    <div className="space-y-6">
      {/* Controls */}
      <div className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-4 shadow-sm lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative max-w-sm flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search code or name..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              aria-label="Search projects"
              className="w-full rounded-lg border border-input bg-background py-2 pl-10 pr-4 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 transition"
            />
          </div>

          <select
            value={clientFilter}
            onChange={(e) => setClientFilter(e.target.value)}
            aria-label="Filter by client"
            className="rounded-lg border border-input bg-background px-3 py-2 text-xs font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 transition"
          >
            <option value="ALL">All Clients</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by status"
            className="rounded-lg border border-input bg-background px-3 py-2 text-xs font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 transition"
          >
            <option value="ALL">All Statuses</option>
            <option value="DRAFT">Draft</option>
            <option value="PLANNING">Planning</option>
            <option value="ACTIVE">Active</option>
            <option value="ON_HOLD">On Hold</option>
            <option value="COMPLETED">Completed</option>
            <option value="CANCELLED">Cancelled</option>
          </select>
        </div>

        <button
          onClick={openAddModal}
          className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-sm transition hover:bg-primary/90"
        >
          <Plus className="size-4" /> Create Project
        </button>
      </div>

      {/* Grid of Projects */}
      {filteredProjects.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card/50 py-14 text-center">
          <FolderKanban className="mx-auto size-7 text-muted-foreground/50" />
          <p className="mt-3 text-sm font-medium text-muted-foreground">
            No projects match your filters.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {filteredProjects.map((proj) => {
            const activeMembers =
              proj.members?.filter((m: any) => m.isActive) || [];
            return (
              <div
                key={proj.id}
                className="flex flex-col justify-between rounded-2xl border border-border bg-card p-6 shadow-sm transition hover:border-primary/30 hover:shadow-md"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <span className="inline-block rounded border border-primary/15 bg-primary/5 px-2 py-0.5 font-mono text-xs font-bold text-primary">
                        {proj.projectCode}
                      </span>
                      <h3 className="mt-2 text-lg font-bold text-foreground">
                        {proj.name}
                      </h3>
                      <p className="text-xs text-muted-foreground">
                        Client: {proj.client?.name}
                      </p>
                    </div>
                    <button
                      onClick={() => openEditModal(proj)}
                      className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-border bg-muted/40 px-2.5 py-1 text-xs font-semibold text-foreground transition hover:bg-muted"
                    >
                      <Edit2 className="size-3.5" /> Edit
                    </button>
                  </div>

                  <p className="mt-3 line-clamp-2 text-xs text-muted-foreground">
                    {proj.description || "No description provided."}
                  </p>

                  {/* Delivery Manager */}
                  <div className="mt-5 space-y-2 rounded-xl border border-border bg-muted/30 p-4">
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                      <User className="size-3.5 text-violet-500" />
                      <span>Delivery Manager</span>
                    </div>
                    <div className="text-xs font-bold text-foreground">
                      {proj.deliveryManager?.displayName}{" "}
                      <span className="font-normal text-muted-foreground">
                        ({proj.deliveryManager?.email})
                      </span>
                    </div>
                  </div>

                  {/* Timeline */}
                  <div className="mt-5 grid grid-cols-2 gap-4 text-xs">
                    <div>
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                        Start Date
                      </span>
                      <span className="mt-1 flex items-center gap-1 font-medium text-foreground tabular-nums">
                        <Calendar className="size-3.5 text-muted-foreground" />
                        {new Date(proj.startDate).toLocaleDateString()}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                        End Date
                      </span>
                      <span className="mt-1 flex items-center gap-1 font-medium text-foreground tabular-nums">
                        <Calendar className="size-3.5 text-muted-foreground" />
                        {proj.endDate
                          ? new Date(proj.endDate).toLocaleDateString()
                          : "Ongoing"}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="mt-6 flex items-center justify-between border-t border-border pt-4 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1.5">
                    <FolderKanban className="size-3.5" />
                    {activeMembers.length} Mapped{" "}
                    {activeMembers.length === 1 ? "Member" : "Members"}
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-semibold uppercase">
                    <span
                      className={`size-1.5 rounded-full ${
                        proj.status === "ACTIVE"
                          ? "bg-emerald-500"
                          : "bg-muted-foreground"
                      }`}
                    />
                    {proj.status}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* CRUD MODAL */}
      {isModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          onClick={() => !isPending && setIsModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={editProjectId ? "Edit project" : "Create project"}
            onClick={(e) => e.stopPropagation()}
            className="wp-rise max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-border bg-card p-6 shadow-2xl"
          >
            <div className="mb-5 flex items-center justify-between border-b border-border pb-3">
              <h3 className="flex items-center gap-2 text-base font-semibold text-foreground">
                <FolderKanban className="size-4.5 text-primary" />
                {editProjectId ? "Edit Project Details" : "Create New Project"}
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                aria-label="Close"
                className="rounded-lg p-1 text-muted-foreground transition hover:bg-muted hover:text-foreground"
              >
                <X className="size-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className={fieldLabel}>Project Code (unique) *</label>
                  <input
                    type="text"
                    required
                    value={formData.projectCode}
                    onChange={(e) =>
                      setFormData((p) => ({
                        ...p,
                        projectCode: e.target.value.toUpperCase(),
                      }))
                    }
                    placeholder="PRJ-101"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={fieldLabel}>Project Name *</label>
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) =>
                      setFormData((p) => ({ ...p, name: e.target.value }))
                    }
                    placeholder="Workpilot Enterprise Deployment"
                    className={inputClass}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className={fieldLabel}>Description</label>
                  <textarea
                    value={formData.description}
                    onChange={(e) =>
                      setFormData((p) => ({
                        ...p,
                        description: e.target.value,
                      }))
                    }
                    placeholder="Scope of work details..."
                    rows={2}
                    className={`${inputClass} resize-none`}
                  />
                </div>
                <div>
                  <label className={fieldLabel}>Associated Client *</label>
                  <select
                    value={formData.clientId}
                    onChange={(e) =>
                      setFormData((p) => ({ ...p, clientId: e.target.value }))
                    }
                    className={inputClass}
                  >
                    {clients.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={fieldLabel}>Delivery Manager *</label>
                  <select
                    value={formData.deliveryManagerId}
                    onChange={(e) =>
                      setFormData((p) => ({
                        ...p,
                        deliveryManagerId: e.target.value,
                      }))
                    }
                    className={inputClass}
                  >
                    {users.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.displayName} ({u.employeeCode})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={fieldLabel}>Billing Mode *</label>
                  <select
                    value={formData.billingModel}
                    onChange={(e) =>
                      setFormData((p) => ({
                        ...p,
                        billingModel: e.target.value,
                      }))
                    }
                    className={inputClass}
                  >
                    <option value="TIME_AND_MATERIAL">Time &amp; Material</option>
                    <option value="FIXED_PRICE">Fixed Price</option>
                    <option value="INTERNAL">Internal</option>
                  </select>
                </div>
                <div>
                  <label className={fieldLabel}>Project Status *</label>
                  <select
                    value={formData.status}
                    onChange={(e) =>
                      setFormData((p) => ({ ...p, status: e.target.value }))
                    }
                    className={inputClass}
                  >
                    <option value="DRAFT">Draft</option>
                    <option value="PLANNING">Planning</option>
                    <option value="ACTIVE">Active</option>
                    <option value="ON_HOLD">On Hold</option>
                    <option value="COMPLETED">Completed</option>
                    <option value="CANCELLED">Cancelled</option>
                  </select>
                </div>
                <div>
                  <label className={fieldLabel}>Start Date *</label>
                  <input
                    type="date"
                    required
                    value={formData.startDate}
                    onChange={(e) =>
                      setFormData((p) => ({ ...p, startDate: e.target.value }))
                    }
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={fieldLabel}>End Date</label>
                  <input
                    type="date"
                    value={formData.endDate}
                    onChange={(e) =>
                      setFormData((p) => ({ ...p, endDate: e.target.value }))
                    }
                    className={inputClass}
                  />
                </div>
              </div>

              <label className="flex w-fit cursor-pointer items-center gap-2 py-1 text-xs font-semibold text-foreground">
                <input
                  type="checkbox"
                  checked={formData.isActive}
                  onChange={(e) =>
                    setFormData((p) => ({ ...p, isActive: e.target.checked }))
                  }
                  className="size-4 rounded border-input accent-primary"
                />
                Mark as Active Project
              </label>

              {/* Members subform */}
              <div className="mt-2 border-t border-border pt-4">
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-primary">
                    Allocate Team Members
                  </span>
                  <button
                    type="button"
                    onClick={handleAddMember}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-border bg-muted/40 px-2.5 py-1 text-[10px] font-bold text-foreground transition hover:bg-muted"
                  >
                    <Plus className="size-3" /> Allocate Member
                  </button>
                </div>

                <div className="wp-scroll max-h-52 space-y-3 overflow-y-auto pr-1">
                  {formData.members.map((member, index) => (
                    <div
                      key={index}
                      className="relative space-y-3 rounded-xl border border-border bg-muted/30 p-3"
                    >
                      <button
                        type="button"
                        onClick={() => handleRemoveMember(index)}
                        aria-label="Remove member"
                        className="absolute right-3 top-3 text-muted-foreground transition hover:text-destructive"
                      >
                        <X className="size-4" />
                      </button>

                      <div className="grid grid-cols-1 gap-3 pr-6 sm:grid-cols-3">
                        <div>
                          <label className={subLabel}>Employee</label>
                          <select
                            value={member.userId}
                            onChange={(e) =>
                              handleMemberChange(index, "userId", e.target.value)
                            }
                            className={smInputClass}
                          >
                            {users.map((u) => (
                              <option key={u.id} value={u.id}>
                                {u.displayName}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className={subLabel}>Project Role</label>
                          <select
                            value={member.projectRoleId}
                            onChange={(e) =>
                              handleMemberChange(
                                index,
                                "projectRoleId",
                                e.target.value
                              )
                            }
                            className={smInputClass}
                          >
                            {projectRoles.map((pr) => (
                              <option key={pr.id} value={pr.id}>
                                {pr.name}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className={subLabel}>Active Status</label>
                          <label className="flex cursor-pointer items-center gap-1.5 pt-2 text-xs text-foreground">
                            <input
                              type="checkbox"
                              checked={member.isActive}
                              onChange={(e) =>
                                handleMemberChange(
                                  index,
                                  "isActive",
                                  e.target.checked
                                )
                              }
                              className="size-3.5 rounded border-input accent-primary"
                            />
                            <span>Active</span>
                          </label>
                        </div>
                        <div>
                          <label className={subLabel}>Allocation Start</label>
                          <input
                            type="date"
                            required
                            value={member.startDate}
                            onChange={(e) =>
                              handleMemberChange(
                                index,
                                "startDate",
                                e.target.value
                              )
                            }
                            className={smInputClass}
                          />
                        </div>
                        <div>
                          <label className={subLabel}>Allocation End</label>
                          <input
                            type="date"
                            value={member.endDate}
                            onChange={(e) =>
                              handleMemberChange(
                                index,
                                "endDate",
                                e.target.value
                              )
                            }
                            className={smInputClass}
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                  {formData.members.length === 0 && (
                    <div className="rounded-xl border border-dashed border-border py-4 text-center text-xs italic text-muted-foreground">
                      No team members allocated.
                    </div>
                  )}
                </div>
              </div>

              {/* WBS Activities subform */}
              <div className="mt-4 border-t border-border pt-4">
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                    WBS Activities / Scope Tasks
                  </span>
                  <button
                    type="button"
                    onClick={handleAddActivity}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-border bg-muted/40 px-2.5 py-1 text-[10px] font-bold text-foreground transition hover:bg-muted"
                  >
                    <Plus className="size-3" /> Add Task/Activity
                  </button>
                </div>

                <div className="wp-scroll max-h-52 space-y-3 overflow-y-auto pr-1">
                  {formData.activities.map((act, index) => (
                    <div
                      key={index}
                      className="relative space-y-3 rounded-xl border border-border bg-muted/30 p-3"
                    >
                      <button
                        type="button"
                        onClick={() => handleRemoveActivity(index)}
                        aria-label="Remove activity"
                        className="absolute right-3 top-3 text-muted-foreground transition hover:text-destructive"
                      >
                        <X className="size-4" />
                      </button>

                      <div className="grid grid-cols-1 gap-3 pr-6 sm:grid-cols-3">
                        <div>
                          <label className={subLabel}>Activity Name</label>
                          <input
                            type="text"
                            required
                            placeholder="e.g. Code Review"
                            value={act.name}
                            onChange={(e) =>
                              handleActivityChange(index, "name", e.target.value)
                            }
                            className={smInputClass}
                          />
                        </div>
                        <div>
                          <label className={subLabel}>Billing Type</label>
                          <select
                            value={act.billingType}
                            onChange={(e) =>
                              handleActivityChange(
                                index,
                                "billingType",
                                e.target.value
                              )
                            }
                            className={smInputClass}
                          >
                            <option value="BILLABLE">Billable</option>
                            <option value="NON_BILLABLE">Non-Billable</option>
                          </select>
                        </div>
                        <div>
                          <label className={subLabel}>Active Status</label>
                          <label className="flex cursor-pointer items-center gap-1.5 pt-2 text-xs text-foreground">
                            <input
                              type="checkbox"
                              checked={act.isActive}
                              onChange={(e) =>
                                handleActivityChange(
                                  index,
                                  "isActive",
                                  e.target.checked
                                )
                              }
                              className="size-3.5 rounded border-input accent-primary"
                            />
                            <span>Active</span>
                          </label>
                        </div>
                        <div className="sm:col-span-3">
                          <label className={subLabel}>Description</label>
                          <input
                            type="text"
                            placeholder="Task description..."
                            value={act.description || ""}
                            onChange={(e) =>
                              handleActivityChange(
                                index,
                                "description",
                                e.target.value
                              )
                            }
                            className={smInputClass}
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                  {formData.activities.length === 0 && (
                    <div className="rounded-xl border border-dashed border-border py-4 text-center text-xs italic text-muted-foreground">
                      No WBS scope tasks defined.
                    </div>
                  )}
                </div>
              </div>

              {errorMsg && (
                <div
                  role="alert"
                  className="rounded-lg border border-destructive/30 bg-destructive/10 px-2.5 py-1.5 text-xs text-destructive"
                >
                  {errorMsg}
                </div>
              )}
              {successMsg && (
                <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                  {successMsg}
                </div>
              )}

              <div className="mt-4 flex justify-end gap-2 border-t border-border pt-3">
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
                  Save Project
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
