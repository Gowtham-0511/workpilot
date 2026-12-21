"use client";

import React, { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  upsertDepartment,
  upsertDesignation,
  upsertProjectRole,
} from "../actions/admin";
import {
  Plus,
  Edit2,
  Loader2,
  Building,
  Briefcase,
  UserCheck,
  CheckCircle2,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface OrganizationManagementClientProps {
  initialDepartments: any[];
  initialDesignations: any[];
  initialProjectRoles: any[];
}

type TabKey = "departments" | "designations" | "projectRoles";

const fieldLabel =
  "font-clock text-[0.6rem] uppercase tracking-[0.16em] text-muted-foreground";

const headCls =
  "font-clock text-[0.62rem] uppercase tracking-[0.14em] text-muted-foreground";

const TABS: { key: TabKey; label: string; icon: typeof Building }[] = [
  { key: "departments", label: "Departments", icon: Building },
  { key: "designations", label: "Designations", icon: Briefcase },
  { key: "projectRoles", label: "Project Roles", icon: UserCheck },
];

function StatusBadge({ active }: { active: boolean }) {
  return (
    <Badge
      variant="outline"
      className={cn(
        "gap-1.5",
        active
          ? "border-success/30 bg-success/10 text-success"
          : "border-border bg-muted text-muted-foreground"
      )}
    >
      <span
        className={cn(
          "size-1.5 rounded-full",
          active ? "bg-success" : "bg-muted-foreground/50"
        )}
      />
      {active ? "Active" : "Inactive"}
    </Badge>
  );
}

export default function OrganizationManagementClient({
  initialDepartments,
  initialDesignations,
  initialProjectRoles,
}: OrganizationManagementClientProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<TabKey>("departments");
  // Read straight from props: router.refresh() re-renders with fresh data and keeps the open tab.
  const departments = initialDepartments;
  const designations = initialDesignations;
  const projectRoles = initialProjectRoles;
  const [isPending, startTransition] = useTransition();

  // Modal states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  // Department Form state
  const [editDeptId, setEditDeptId] = useState<string | null>(null);
  const [deptForm, setDeptForm] = useState({
    code: "",
    name: "",
    description: "",
    isActive: true,
  });

  // Designation Form state
  const [editDesigId, setEditDesigId] = useState<string | null>(null);
  const [desigForm, setDesigForm] = useState({
    name: "",
    level: 1,
    description: "",
    isActive: true,
  });

  // Project Role Form state
  const [editProjRoleId, setEditProjRoleId] = useState<string | null>(null);
  const [projRoleForm, setProjRoleForm] = useState({
    name: "",
    description: "",
    isActive: true,
  });

  const openAddDept = () => {
    setEditDeptId(null);
    setDeptForm({ code: "", name: "", description: "", isActive: true });
    setErrorMsg("");
    setSuccessMsg("");
    setIsModalOpen(true);
  };

  const openEditDept = (dept: any) => {
    setEditDeptId(dept.id);
    setDeptForm({
      code: dept.code,
      name: dept.name,
      description: dept.description || "",
      isActive: dept.isActive,
    });
    setErrorMsg("");
    setSuccessMsg("");
    setIsModalOpen(true);
  };

  const openAddDesig = () => {
    setEditDesigId(null);
    setDesigForm({ name: "", level: 1, description: "", isActive: true });
    setErrorMsg("");
    setSuccessMsg("");
    setIsModalOpen(true);
  };

  const openEditDesig = (desig: any) => {
    setEditDesigId(desig.id);
    setDesigForm({
      name: desig.name,
      level: desig.level,
      description: desig.description || "",
      isActive: desig.isActive,
    });
    setErrorMsg("");
    setSuccessMsg("");
    setIsModalOpen(true);
  };

  const openAddProjRole = () => {
    setEditProjRoleId(null);
    setProjRoleForm({ name: "", description: "", isActive: true });
    setErrorMsg("");
    setSuccessMsg("");
    setIsModalOpen(true);
  };

  const openEditProjRole = (role: any) => {
    setEditProjRoleId(role.id);
    setProjRoleForm({
      name: role.name,
      description: role.description || "",
      isActive: role.isActive,
    });
    setErrorMsg("");
    setSuccessMsg("");
    setIsModalOpen(true);
  };

  const handleDeptSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");

    if (!deptForm.code.trim() || !deptForm.name.trim()) {
      setErrorMsg("Code and name are required.");
      return;
    }

    startTransition(async () => {
      const res = await upsertDepartment({
        id: editDeptId || undefined,
        ...deptForm,
      });

      if (res.success) {
        setSuccessMsg(
          editDeptId
            ? "Department updated successfully!"
            : "Department created successfully!"
        );
        setTimeout(() => {
          setIsModalOpen(false);
          router.refresh();
        }, 800);
      } else {
        setErrorMsg(res.error || "Failed to save department.");
      }
    });
  };

  const handleDesigSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");

    if (!desigForm.name.trim()) {
      setErrorMsg("Name is required.");
      return;
    }

    startTransition(async () => {
      const res = await upsertDesignation({
        id: editDesigId || undefined,
        ...desigForm,
      });

      if (res.success) {
        setSuccessMsg(
          editDesigId
            ? "Designation updated successfully!"
            : "Designation created successfully!"
        );
        setTimeout(() => {
          setIsModalOpen(false);
          router.refresh();
        }, 800);
      } else {
        setErrorMsg(res.error || "Failed to save designation.");
      }
    });
  };

  const handleProjRoleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");

    if (!projRoleForm.name.trim()) {
      setErrorMsg("Project role name is required.");
      return;
    }

    startTransition(async () => {
      const res = await upsertProjectRole({
        id: editProjRoleId || undefined,
        ...projRoleForm,
      });

      if (res.success) {
        setSuccessMsg(
          editProjRoleId ? "Project role updated!" : "Project role created!"
        );
        setTimeout(() => {
          setIsModalOpen(false);
          router.refresh();
        }, 800);
      } else {
        setErrorMsg(res.error || "Failed to save project role.");
      }
    });
  };

  const counts: Record<TabKey, number> = {
    departments: departments.length,
    designations: designations.length,
    projectRoles: projectRoles.length,
  };

  const addHandlers: Record<TabKey, () => void> = {
    departments: openAddDept,
    designations: openAddDesig,
    projectRoles: openAddProjRole,
  };

  const addLabels: Record<TabKey, string> = {
    departments: "Add Department",
    designations: "Add Designation",
    projectRoles: "Add Project Role",
  };

  const activeMeta = TABS.find((t) => t.key === activeTab)!;

  return (
    <div className="space-y-5">
      {/* Tabs Nav */}
      <div className="flex gap-1 overflow-x-auto border-b border-border">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={cn(
                "flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition-colors",
                isActive
                  ? "border-primary text-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              )}
            >
              <Icon className="size-4" />
              {tab.label}
              <span
                className={cn(
                  "rounded-full px-1.5 py-0.5 font-clock text-[0.6rem] tabular-nums",
                  isActive
                    ? "bg-primary/10 text-primary"
                    : "bg-muted text-muted-foreground"
                )}
              >
                {counts[tab.key]}
              </span>
            </button>
          );
        })}
      </div>

      {/* Toolbar */}
      <div className="flex items-center justify-between px-1">
        <h3 className="font-clock text-[0.66rem] uppercase tracking-[0.16em] text-muted-foreground">
          {activeMeta.label} · {counts[activeTab]}
        </h3>
        <Button size="sm" onClick={addHandlers[activeTab]}>
          <Plus /> {addLabels[activeTab]}
        </Button>
      </div>

      {/* DEPARTMENT TAB PANEL */}
      {activeTab === "departments" && (
        <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40 hover:bg-muted/40">
                  <TableHead className={headCls}>Code</TableHead>
                  <TableHead className={headCls}>Name</TableHead>
                  <TableHead className={headCls}>Description</TableHead>
                  <TableHead className={headCls}>Status</TableHead>
                  <TableHead className={cn(headCls, "text-right")}>
                    Actions
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {departments.length === 0 ? (
                  <EmptyRow colSpan={5} label="No departments yet." />
                ) : (
                  departments.map((dept) => (
                    <TableRow key={dept.id} className="border-border">
                      <TableCell className="font-clock text-xs font-medium uppercase tracking-[0.08em] text-foreground">
                        {dept.code}
                      </TableCell>
                      <TableCell className="font-medium text-foreground">
                        {dept.name}
                      </TableCell>
                      <TableCell className="max-w-[420px] whitespace-normal break-words text-xs text-muted-foreground">
                        {dept.description || "—"}
                      </TableCell>
                      <TableCell>
                        <StatusBadge active={dept.isActive} />
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openEditDept(dept)}
                        >
                          <Edit2 /> Edit
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </div>
      )}

      {/* DESIGNATION TAB PANEL */}
      {activeTab === "designations" && (
        <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40 hover:bg-muted/40">
                  <TableHead className={headCls}>Level</TableHead>
                  <TableHead className={headCls}>Designation</TableHead>
                  <TableHead className={headCls}>Description</TableHead>
                  <TableHead className={headCls}>Status</TableHead>
                  <TableHead className={cn(headCls, "text-right")}>
                    Actions
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {designations.length === 0 ? (
                  <EmptyRow colSpan={5} label="No designations yet." />
                ) : (
                  designations.map((desig) => (
                    <TableRow key={desig.id} className="border-border">
                      <TableCell>
                        <Badge
                          variant="outline"
                          className="border-primary/30 bg-primary/10 font-clock text-primary"
                        >
                          L{desig.level}
                        </Badge>
                      </TableCell>
                      <TableCell className="font-medium text-foreground">
                        {desig.name}
                      </TableCell>
                      <TableCell className="max-w-[420px] whitespace-normal break-words text-xs text-muted-foreground">
                        {desig.description || "—"}
                      </TableCell>
                      <TableCell>
                        <StatusBadge active={desig.isActive} />
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openEditDesig(desig)}
                        >
                          <Edit2 /> Edit
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </div>
      )}

      {/* PROJECT ROLES TAB PANEL */}
      {activeTab === "projectRoles" && (
        <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40 hover:bg-muted/40">
                  <TableHead className={headCls}>Role Name</TableHead>
                  <TableHead className={headCls}>Description</TableHead>
                  <TableHead className={headCls}>Status</TableHead>
                  <TableHead className={cn(headCls, "text-right")}>
                    Actions
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {projectRoles.length === 0 ? (
                  <EmptyRow colSpan={4} label="No project roles yet." />
                ) : (
                  projectRoles.map((role) => (
                    <TableRow key={role.id} className="border-border">
                      <TableCell className="font-medium text-foreground">
                        {role.name}
                      </TableCell>
                      <TableCell className="max-w-[420px] whitespace-normal break-words text-xs text-muted-foreground">
                        {role.description || "—"}
                      </TableCell>
                      <TableCell>
                        <StatusBadge active={role.isActive} />
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openEditProjRole(role)}
                        >
                          <Edit2 /> Edit
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </div>
      )}

      {/* DEPARTMENT MODAL */}
      <Dialog
        open={isModalOpen && activeTab === "departments"}
        onOpenChange={setIsModalOpen}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 font-display">
              <Building className="size-5 text-primary" />
              {editDeptId ? "Edit department" : "Add department"}
            </DialogTitle>
            <DialogDescription>
              Departments group employees by operational function.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleDeptSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label className={fieldLabel}>Department Code *</Label>
              <Input
                required
                value={deptForm.code}
                onChange={(e) =>
                  setDeptForm((p) => ({
                    ...p,
                    code: e.target.value.toUpperCase(),
                  }))
                }
                placeholder="ENG"
              />
            </div>
            <div className="space-y-1.5">
              <Label className={fieldLabel}>Department Name *</Label>
              <Input
                required
                value={deptForm.name}
                onChange={(e) =>
                  setDeptForm((p) => ({ ...p, name: e.target.value }))
                }
                placeholder="Engineering"
              />
            </div>
            <div className="space-y-1.5">
              <Label className={fieldLabel}>Description</Label>
              <Textarea
                value={deptForm.description}
                onChange={(e) =>
                  setDeptForm((p) => ({ ...p, description: e.target.value }))
                }
                placeholder="Product engineering department…"
                rows={3}
              />
            </div>
            <ActiveToggle
              checked={deptForm.isActive}
              onChange={(v) => setDeptForm((p) => ({ ...p, isActive: v }))}
            />

            <FormMessages errorMsg={errorMsg} successMsg={successMsg} />

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsModalOpen(false)}
                disabled={isPending}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending && <Loader2 className="animate-spin" />}
                Save Department
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* DESIGNATION MODAL */}
      <Dialog
        open={isModalOpen && activeTab === "designations"}
        onOpenChange={setIsModalOpen}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 font-display">
              <Briefcase className="size-5 text-primary" />
              {editDesigId ? "Edit designation" : "Add designation"}
            </DialogTitle>
            <DialogDescription>
              Designations define seniority via a hierarchy level.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleDesigSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label className={fieldLabel}>Hierarchy Level *</Label>
              <Input
                type="number"
                required
                min={1}
                value={desigForm.level}
                onChange={(e) =>
                  setDesigForm((p) => ({
                    ...p,
                    level: parseInt(e.target.value) || 1,
                  }))
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label className={fieldLabel}>Designation Name *</Label>
              <Input
                required
                value={desigForm.name}
                onChange={(e) =>
                  setDesigForm((p) => ({ ...p, name: e.target.value }))
                }
                placeholder="Software Engineer"
              />
            </div>
            <div className="space-y-1.5">
              <Label className={fieldLabel}>Description</Label>
              <Textarea
                value={desigForm.description}
                onChange={(e) =>
                  setDesigForm((p) => ({ ...p, description: e.target.value }))
                }
                placeholder="Professional engineering scope…"
                rows={3}
              />
            </div>
            <ActiveToggle
              checked={desigForm.isActive}
              onChange={(v) => setDesigForm((p) => ({ ...p, isActive: v }))}
            />

            <FormMessages errorMsg={errorMsg} successMsg={successMsg} />

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsModalOpen(false)}
                disabled={isPending}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending && <Loader2 className="animate-spin" />}
                Save Designation
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* PROJECT ROLE MODAL */}
      <Dialog
        open={isModalOpen && activeTab === "projectRoles"}
        onOpenChange={setIsModalOpen}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 font-display">
              <UserCheck className="size-5 text-primary" />
              {editProjRoleId ? "Edit project role" : "Add project role"}
            </DialogTitle>
            <DialogDescription>
              Project roles describe a person&apos;s function on a project.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleProjRoleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label className={fieldLabel}>Project Role Name *</Label>
              <Input
                required
                value={projRoleForm.name}
                onChange={(e) =>
                  setProjRoleForm((p) => ({ ...p, name: e.target.value }))
                }
                placeholder="Lead Developer"
              />
            </div>
            <div className="space-y-1.5">
              <Label className={fieldLabel}>Description</Label>
              <Textarea
                value={projRoleForm.description}
                onChange={(e) =>
                  setProjRoleForm((p) => ({ ...p, description: e.target.value }))
                }
                placeholder="Primary project responsibilities…"
                rows={3}
              />
            </div>
            <ActiveToggle
              checked={projRoleForm.isActive}
              onChange={(v) => setProjRoleForm((p) => ({ ...p, isActive: v }))}
            />

            <FormMessages errorMsg={errorMsg} successMsg={successMsg} />

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsModalOpen(false)}
                disabled={isPending}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending && <Loader2 className="animate-spin" />}
                Save Project Role
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function EmptyRow({ colSpan, label }: { colSpan: number; label: string }) {
  return (
    <TableRow className="hover:bg-transparent">
      <TableCell
        colSpan={colSpan}
        className="h-24 text-center text-sm text-muted-foreground"
      >
        {label}
      </TableCell>
    </TableRow>
  );
}

function ActiveToggle({
  checked,
  onChange,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <label className="flex w-fit cursor-pointer select-none items-center gap-2.5">
      <Checkbox
        checked={checked}
        onCheckedChange={(c) => onChange(c === true)}
      />
      <span className="text-sm font-medium text-foreground">Mark as active</span>
    </label>
  );
}

function FormMessages({
  errorMsg,
  successMsg,
}: {
  errorMsg: string;
  successMsg: string;
}) {
  return (
    <>
      {errorMsg && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
          {errorMsg}
        </div>
      )}
      {successMsg && (
        <div className="flex items-center gap-2 rounded-lg border border-success/30 bg-success/10 px-3 py-2 text-xs text-success">
          <CheckCircle2 className="size-3.5" />
          {successMsg}
        </div>
      )}
    </>
  );
}
