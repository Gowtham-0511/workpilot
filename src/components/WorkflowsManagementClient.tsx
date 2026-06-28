"use client";

import React, { useState, useTransition } from "react";
import { upsertWorkflowStep, deleteWorkflowStep } from "../actions/admin";
import { Plus, Loader2, GitBranch, Trash2, CheckCircle2 } from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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

interface WorkflowsManagementClientProps {
  initialWorkflows: any[];
  countries: any[];
  roles: any[];
}

const fieldLabel =
  "font-clock text-[0.6rem] uppercase tracking-[0.16em] text-muted-foreground";

const headCls =
  "font-clock text-[0.62rem] uppercase tracking-[0.14em] text-muted-foreground";

const GLOBAL = "__global__";

export default function WorkflowsManagementClient({
  initialWorkflows,
  countries,
  roles,
}: WorkflowsManagementClientProps) {
  const [workflows] = useState(initialWorkflows);
  const [isPending, startTransition] = useTransition();

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const [formData, setFormData] = useState({
    id: "",
    countryId: "",
    employeeStatus: "PROJECT",
    approvalLevel: "DELIVERY_MANAGER",
    approverRoleId: roles[0]?.id || "",
    sequence: 1,
    isActive: true,
  });

  const openAddStep = () => {
    setFormData({
      id: "",
      countryId: "",
      employeeStatus: "PROJECT",
      approvalLevel: "DELIVERY_MANAGER",
      approverRoleId: roles[0]?.id || "",
      sequence: workflows.length + 1,
      isActive: true,
    });
    setErrorMsg("");
    setSuccessMsg("");
    setIsModalOpen(true);
  };

  const handleWorkflowSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");

    if (!formData.approverRoleId) {
      setErrorMsg("Please select an approver role.");
      return;
    }

    startTransition(async () => {
      const res = await upsertWorkflowStep({
        id: formData.id || undefined,
        countryId: formData.countryId || undefined,
        employeeStatus: formData.employeeStatus as any,
        approvalLevel: formData.approvalLevel as any,
        approverRoleId: formData.approverRoleId,
        sequence: Number(formData.sequence) || 1,
        isActive: formData.isActive,
      });

      if (res.success) {
        setSuccessMsg("Workflow step registered!");
        setTimeout(() => {
          setIsModalOpen(false);
          window.location.reload();
        }, 1000);
      } else {
        setErrorMsg(res.error || "Failed to register workflow step.");
      }
    });
  };

  const handleDeleteStep = (id: string) => {
    if (!confirm("Are you sure you want to remove this step from the workflow?"))
      return;

    startTransition(async () => {
      const res = await deleteWorkflowStep(id);
      if (res.success) {
        window.location.reload();
      } else {
        alert(res.error || "Failed to remove workflow step.");
      }
    });
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-col gap-4 rounded-xl border border-border bg-card p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="font-clock text-[0.66rem] uppercase tracking-[0.16em] text-muted-foreground">
            Approval Sequences · {workflows.length}
          </h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Define how submitted hours propagate up the management chain.
          </p>
        </div>
        <Button
          size="sm"
          onClick={openAddStep}
          className="self-start sm:self-auto"
        >
          <Plus /> Add Workflow Step
        </Button>
      </div>

      {/* Workflows table */}
      <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/40 hover:bg-muted/40">
                <TableHead className={headCls}>Step</TableHead>
                <TableHead className={headCls}>Country</TableHead>
                <TableHead className={headCls}>Allocation Type</TableHead>
                <TableHead className={headCls}>Approver Role</TableHead>
                <TableHead className={cn(headCls, "text-right")}>
                  Actions
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {workflows.length === 0 ? (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={5} className="h-28 text-center align-middle">
                    <div className="flex flex-col items-center gap-1">
                      <GitBranch className="size-7 text-muted-foreground/40" />
                      <p className="text-sm font-medium text-foreground">
                        No workflows configured
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Default approval rules apply until steps are added.
                      </p>
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                workflows.map((step) => (
                  <TableRow key={step.id} className="border-border">
                    <TableCell>
                      <div className="flex items-center gap-2.5">
                        <span className="flex size-6 items-center justify-center rounded-full bg-primary/10 font-clock text-xs font-semibold text-primary ring-1 ring-inset ring-primary/20">
                          {step.sequence}
                        </span>
                        <span className="font-medium text-foreground">
                          Step {step.sequence}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell>
                      {step.country?.name ? (
                        <span className="text-sm text-foreground">
                          {step.country.name}
                        </span>
                      ) : (
                        <span className="text-sm italic text-muted-foreground">
                          Global · all regions
                        </span>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant="outline"
                        className={cn(
                          step.employeeStatus === "PROJECT"
                            ? "border-primary/30 bg-primary/10 text-primary"
                            : "border-warning/30 bg-warning/10 text-warning"
                        )}
                      >
                        {step.employeeStatus}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant="outline"
                        className="font-clock uppercase tracking-[0.08em]"
                      >
                        {step.approverRole?.name}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => handleDeleteStep(step.id)}
                        aria-label={`Remove step ${step.sequence}`}
                        className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                      >
                        <Trash2 />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      {/* WORKFLOW STEP MODAL */}
      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 font-display">
              <GitBranch className="size-5 text-primary" />
              Add workflow step
            </DialogTitle>
            <DialogDescription>
              Map an allocation type to the role that must approve its hours.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleWorkflowSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label className={fieldLabel}>Country (empty = global)</Label>
              <Select
                value={formData.countryId || GLOBAL}
                onValueChange={(v) =>
                  setFormData((p) => ({
                    ...p,
                    countryId: v === GLOBAL ? "" : v,
                  }))
                }
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={GLOBAL}>Global rule · all regions</SelectItem>
                  {countries.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label className={fieldLabel}>Target Allocation Status *</Label>
              <Select
                value={formData.employeeStatus}
                onValueChange={(v) =>
                  setFormData((p) => ({ ...p, employeeStatus: v }))
                }
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="PROJECT">
                    Project · delivery-allocated
                  </SelectItem>
                  <SelectItem value="BENCH">Bench · unallocated</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label className={fieldLabel}>Approval Level *</Label>
              <Select
                value={formData.approvalLevel}
                onValueChange={(v) =>
                  setFormData((p) => ({ ...p, approvalLevel: v }))
                }
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="DELIVERY_MANAGER">
                    Delivery Manager
                  </SelectItem>
                  <SelectItem value="TMG">TMG (Talent Management)</SelectItem>
                  <SelectItem value="VP">Vice President</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label className={fieldLabel}>Approver Role Mapping *</Label>
              <Select
                value={formData.approverRoleId}
                onValueChange={(v) =>
                  setFormData((p) => ({ ...p, approverRoleId: v }))
                }
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select role" />
                </SelectTrigger>
                <SelectContent>
                  {roles.map((r) => (
                    <SelectItem key={r.id} value={r.id}>
                      {r.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label className={fieldLabel}>Sequence Number</Label>
              <Input
                type="number"
                required
                min={1}
                value={formData.sequence}
                onChange={(e) =>
                  setFormData((p) => ({
                    ...p,
                    sequence: parseInt(e.target.value) || 1,
                  }))
                }
              />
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
                Register Step
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
