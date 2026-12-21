"use client";

import React, { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { upsertRole } from "../actions/admin";
import {
  Plus,
  Edit2,
  Loader2,
  ShieldCheck,
  Key,
  CheckCircle2,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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

interface RolesManagementClientProps {
  initialRoles: any[];
  permissions: any[];
}

const fieldLabel =
  "font-clock text-[0.6rem] uppercase tracking-[0.16em] text-muted-foreground";

export default function RolesManagementClient({
  initialRoles,
  permissions,
}: RolesManagementClientProps) {
  const router = useRouter();
  const roles = initialRoles;
  const [isPending, startTransition] = useTransition();

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const [editRoleId, setEditRoleId] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    isActive: true,
    permissionIds: [] as string[],
  });

  // Group permissions by module
  const permissionsByModule = permissions.reduce((acc: any, p) => {
    if (!acc[p.module]) {
      acc[p.module] = [];
    }
    acc[p.module].push(p);
    return acc;
  }, {});

  const openAddRole = () => {
    setEditRoleId(null);
    setFormData({
      name: "",
      description: "",
      isActive: true,
      permissionIds: [],
    });
    setErrorMsg("");
    setSuccessMsg("");
    setIsModalOpen(true);
  };

  const openEditRole = (role: any) => {
    setEditRoleId(role.id);
    setFormData({
      name: role.name,
      description: role.description || "",
      isActive: role.isActive,
      permissionIds:
        role.rolePermissions?.map((rp: any) => rp.permissionId) || [],
    });
    setErrorMsg("");
    setSuccessMsg("");
    setIsModalOpen(true);
  };

  const handlePermissionToggle = (permissionId: string) => {
    setFormData((prev) => {
      const isSelected = prev.permissionIds.includes(permissionId);
      const newPermissionIds = isSelected
        ? prev.permissionIds.filter((id) => id !== permissionId)
        : [...prev.permissionIds, permissionId];
      return { ...prev, permissionIds: newPermissionIds };
    });
  };

  const handleSelectAllInModule = (
    modulePermissions: any[],
    selectAll: boolean
  ) => {
    setFormData((prev) => {
      const moduleIds = modulePermissions.map((mp) => mp.id);
      const otherIds = prev.permissionIds.filter(
        (id) => !moduleIds.includes(id)
      );
      const newPermissionIds = selectAll ? [...otherIds, ...moduleIds] : otherIds;
      return { ...prev, permissionIds: newPermissionIds };
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");

    if (!formData.name.trim()) {
      setErrorMsg("Role name is required.");
      return;
    }

    startTransition(async () => {
      const res = await upsertRole({
        id: editRoleId || undefined,
        ...formData,
      });

      if (res.success) {
        setSuccessMsg(
          editRoleId ? "Role updated successfully!" : "Role created successfully!"
        );
        setTimeout(() => {
          setIsModalOpen(false);
          router.refresh();
        }, 1000);
      } else {
        setErrorMsg(res.error || "Failed to save role.");
      }
    });
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-col gap-4 rounded-xl border border-border bg-card p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="font-clock text-[0.66rem] uppercase tracking-[0.16em] text-muted-foreground">
            RBAC Access Roles · {roles.length}
          </h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Configure authorization profiles and map granular permission tokens.
          </p>
        </div>
        <Button size="sm" onClick={openAddRole} className="self-start sm:self-auto">
          <Plus /> Add Access Role
        </Button>
      </div>

      {/* Roles Grid */}
      {roles.length === 0 ? (
        <div className="flex flex-col items-center gap-1 rounded-xl border border-border bg-card py-16 text-center shadow-sm">
          <ShieldCheck className="size-7 text-muted-foreground/40" />
          <p className="text-sm font-medium text-foreground">No access roles yet</p>
          <p className="text-xs text-muted-foreground">
            Create your first RBAC role to start mapping permissions.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {roles.map((role) => {
            const assignedPermissions =
              role.rolePermissions?.map((rp: any) => rp.permission) || [];
            const moduleCount = new Set(
              assignedPermissions.map((p: any) => p.module)
            ).size;
            return (
              <div
                key={role.id}
                className="flex flex-col rounded-xl border border-border bg-card shadow-sm"
              >
                <div className="flex items-start justify-between gap-3 p-5">
                  <div className="flex min-w-0 items-start gap-3">
                    <div className="rounded-lg bg-primary/10 p-2 text-primary ring-1 ring-inset ring-primary/15">
                      <ShieldCheck className="size-5" />
                    </div>
                    <div className="min-w-0">
                      <h4 className="truncate font-display text-base font-semibold text-foreground">
                        {role.name}
                      </h4>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {role.description || "No description."}
                      </p>
                    </div>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => openEditRole(role)}
                  >
                    <Edit2 /> Edit
                  </Button>
                </div>

                <div className="flex-1 border-t border-border px-5 py-4">
                  <span className={cn(fieldLabel, "mb-2 block")}>
                    Assigned tokens · {assignedPermissions.length}
                  </span>
                  {assignedPermissions.length === 0 ? (
                    <span className="text-xs italic text-muted-foreground">
                      No permission tokens assigned.
                    </span>
                  ) : (
                    <div className="wp-scroll flex max-h-32 flex-wrap gap-1.5 overflow-y-auto pr-1">
                      {assignedPermissions.map((p: any) => (
                        <Badge
                          key={p.id}
                          variant="outline"
                          className="gap-1 font-normal"
                        >
                          <Key className="size-2.5 text-primary/70" />
                          <span className="font-medium text-muted-foreground">
                            {p.module}:
                          </span>
                          {p.name}
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between border-t border-border px-5 py-3">
                  <Badge
                    variant="outline"
                    className={cn(
                      "gap-1.5",
                      role.isActive
                        ? "border-success/30 bg-success/10 text-success"
                        : "border-border bg-muted text-muted-foreground"
                    )}
                  >
                    <span
                      className={cn(
                        "size-1.5 rounded-full",
                        role.isActive ? "bg-success" : "bg-muted-foreground/50"
                      )}
                    />
                    {role.isActive ? "Active" : "Inactive"}
                  </Badge>
                  <span className="font-clock text-[0.62rem] uppercase tracking-[0.12em] text-muted-foreground">
                    {moduleCount} {moduleCount === 1 ? "module" : "modules"}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ROLE MODAL */}
      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="max-h-[90vh] gap-0 overflow-y-auto p-0 sm:max-w-3xl">
          <DialogHeader className="border-b border-border p-6">
            <DialogTitle className="flex items-center gap-2 font-display text-lg">
              <ShieldCheck className="size-5 text-primary" />
              {editRoleId ? "Edit access role" : "Add access role"}
            </DialogTitle>
            <DialogDescription>
              Name the role and map the permission scopes it grants across
              modules.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit}>
            <div className="space-y-5 p-6">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label className={fieldLabel}>Role Name *</Label>
                  <Input
                    required
                    value={formData.name}
                    onChange={(e) =>
                      setFormData((p) => ({ ...p, name: e.target.value }))
                    }
                    placeholder="Project Manager"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className={fieldLabel}>Description</Label>
                  <Input
                    value={formData.description}
                    onChange={(e) =>
                      setFormData((p) => ({ ...p, description: e.target.value }))
                    }
                    placeholder="Role responsibilities…"
                  />
                </div>
              </div>

              <label className="flex w-fit cursor-pointer select-none items-center gap-2.5">
                <Checkbox
                  checked={formData.isActive}
                  onCheckedChange={(checked) =>
                    setFormData((p) => ({ ...p, isActive: checked === true }))
                  }
                />
                <span className="text-sm font-medium text-foreground">
                  Mark as active role
                </span>
              </label>

              {/* Grouped permissions checklist */}
              <div className="space-y-3 border-t border-border pt-4">
                <span className={cn(fieldLabel, "block text-primary")}>
                  Map permission scopes
                </span>

                <div className="wp-scroll max-h-96 space-y-4 overflow-y-auto pr-2">
                  {Object.keys(permissionsByModule).map((module) => {
                    const modulePerms = permissionsByModule[module];
                    const selectedInModule = modulePerms.filter((mp: any) =>
                      formData.permissionIds.includes(mp.id)
                    );
                    const allSelected =
                      selectedInModule.length === modulePerms.length;

                    return (
                      <div
                        key={module}
                        className="space-y-3 rounded-xl border border-border bg-muted/30 p-4"
                      >
                        <div className="flex items-center justify-between border-b border-border pb-2">
                          <span className="font-clock text-[0.62rem] uppercase tracking-[0.14em] text-muted-foreground">
                            {module} module · {selectedInModule.length}/
                            {modulePerms.length}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              handleSelectAllInModule(modulePerms, !allSelected)
                            }
                            className="text-[0.66rem] font-semibold text-primary transition-colors hover:text-primary/80"
                          >
                            {allSelected ? "Deselect all" : "Select all"}
                          </button>
                        </div>

                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                          {modulePerms.map((p: any) => {
                            const isChecked = formData.permissionIds.includes(
                              p.id
                            );
                            return (
                              <label
                                key={p.id}
                                className={cn(
                                  "flex cursor-pointer select-none items-start gap-2.5 rounded-lg border px-3 py-2.5 transition-colors",
                                  isChecked
                                    ? "border-primary/50 bg-primary/10"
                                    : "border-border bg-background hover:bg-accent"
                                )}
                              >
                                <Checkbox
                                  checked={isChecked}
                                  onCheckedChange={() =>
                                    handlePermissionToggle(p.id)
                                  }
                                  className="mt-0.5"
                                />
                                <div className="flex flex-col">
                                  <span className="text-xs font-semibold leading-tight text-foreground">
                                    {p.name}
                                  </span>
                                  {p.description && (
                                    <span className="mt-1 text-[10px] leading-normal text-muted-foreground">
                                      {p.description}
                                    </span>
                                  )}
                                </div>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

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
            </div>

            <DialogFooter className="mx-0 mb-0 rounded-b-xl">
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
                Save Access Role
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
