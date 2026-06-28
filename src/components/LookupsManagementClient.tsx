"use client";

import React, { useState, useTransition } from "react";
import {
  upsertActivityType,
  upsertLeaveType,
  upsertCurrency,
} from "../actions/admin";
import {
  Plus,
  Edit2,
  Loader2,
  ListChecks,
  Heart,
  Coins,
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

interface LookupsManagementClientProps {
  initialActivityTypes: any[];
  initialLeaveTypes: any[];
  initialCurrencies: any[];
  countries: any[];
}

type TabKey = "activity" | "leave" | "currency";

const fieldLabel =
  "font-clock text-[0.6rem] uppercase tracking-[0.16em] text-muted-foreground";

const headCls =
  "font-clock text-[0.62rem] uppercase tracking-[0.14em] text-muted-foreground";

const TABS: { key: TabKey; label: string; icon: typeof ListChecks }[] = [
  { key: "activity", label: "Activity Types", icon: ListChecks },
  { key: "leave", label: "Leave Types", icon: Heart },
  { key: "currency", label: "Currencies", icon: Coins },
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

export default function LookupsManagementClient({
  initialActivityTypes,
  initialLeaveTypes,
  initialCurrencies,
  countries,
}: LookupsManagementClientProps) {
  const [activeTab, setActiveTab] = useState<TabKey>("activity");
  const [isPending, startTransition] = useTransition();

  // Modal control
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  // Activity Form
  const [editActivityId, setEditActivityId] = useState<string | null>(null);
  const [activityForm, setActivityForm] = useState({
    code: "",
    name: "",
    description: "",
    billingType: "BILLABLE",
    isActive: true,
  });

  // Leave Form
  const [editLeaveId, setEditLeaveId] = useState<string | null>(null);
  const [leaveForm, setLeaveForm] = useState({
    code: "",
    name: "",
    description: "",
    countryId: countries[0]?.id || "",
    isPaid: true,
    isActive: true,
  });

  // Currency Form
  const [editCurrencyId, setEditCurrencyId] = useState<string | null>(null);
  const [currencyForm, setCurrencyForm] = useState({
    code: "",
    name: "",
    symbol: "",
    exchangeRate: 1.0,
    isActive: true,
  });

  const openAddActivity = () => {
    setEditActivityId(null);
    setActivityForm({
      code: "",
      name: "",
      description: "",
      billingType: "BILLABLE",
      isActive: true,
    });
    setErrorMsg("");
    setSuccessMsg("");
    setIsModalOpen(true);
  };

  const openEditActivity = (act: any) => {
    setEditActivityId(act.id);
    setActivityForm({
      code: act.code,
      name: act.name,
      description: act.description || "",
      billingType: act.billingType,
      isActive: act.isActive,
    });
    setErrorMsg("");
    setSuccessMsg("");
    setIsModalOpen(true);
  };

  const openAddLeave = () => {
    setEditLeaveId(null);
    setLeaveForm({
      code: "",
      name: "",
      description: "",
      countryId: countries[0]?.id || "",
      isPaid: true,
      isActive: true,
    });
    setErrorMsg("");
    setSuccessMsg("");
    setIsModalOpen(true);
  };

  const openEditLeave = (leave: any) => {
    setEditLeaveId(leave.id);
    setLeaveForm({
      code: leave.code,
      name: leave.name,
      description: leave.description || "",
      countryId: leave.countryId,
      isPaid: leave.isPaid,
      isActive: leave.isActive,
    });
    setErrorMsg("");
    setSuccessMsg("");
    setIsModalOpen(true);
  };

  const openAddCurrency = () => {
    setEditCurrencyId(null);
    setCurrencyForm({
      code: "",
      name: "",
      symbol: "",
      exchangeRate: 1.0,
      isActive: true,
    });
    setErrorMsg("");
    setSuccessMsg("");
    setIsModalOpen(true);
  };

  const openEditCurrency = (cur: any) => {
    setEditCurrencyId(cur.id);
    setCurrencyForm({
      code: cur.code,
      name: cur.name,
      symbol: cur.symbol,
      exchangeRate: Number(cur.exchangeRate) || 1.0,
      isActive: cur.isActive,
    });
    setErrorMsg("");
    setSuccessMsg("");
    setIsModalOpen(true);
  };

  const handleActivitySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");

    if (!activityForm.code || !activityForm.name) {
      setErrorMsg("Code and name are required.");
      return;
    }

    startTransition(async () => {
      const res = await upsertActivityType({
        id: editActivityId || undefined,
        ...activityForm,
        billingType: activityForm.billingType as any,
      });

      if (res.success) {
        setSuccessMsg("Activity type saved successfully!");
        setTimeout(() => {
          setIsModalOpen(false);
          window.location.reload();
        }, 1000);
      } else {
        setErrorMsg(res.error || "Failed to save activity type.");
      }
    });
  };

  const handleLeaveSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");

    if (!leaveForm.code || !leaveForm.name) {
      setErrorMsg("Code and name are required.");
      return;
    }

    startTransition(async () => {
      const res = await upsertLeaveType({
        id: editLeaveId || undefined,
        ...leaveForm,
      });

      if (res.success) {
        setSuccessMsg("Leave type saved successfully!");
        setTimeout(() => {
          setIsModalOpen(false);
          window.location.reload();
        }, 1000);
      } else {
        setErrorMsg(res.error || "Failed to save leave type.");
      }
    });
  };

  const handleCurrencySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");

    if (!currencyForm.code || !currencyForm.name || !currencyForm.symbol) {
      setErrorMsg("Code, name, and symbol are required.");
      return;
    }

    startTransition(async () => {
      const res = await upsertCurrency({
        id: editCurrencyId || undefined,
        ...currencyForm,
      });

      if (res.success) {
        setSuccessMsg("Currency settings updated!");
        setTimeout(() => {
          setIsModalOpen(false);
          window.location.reload();
        }, 1000);
      } else {
        setErrorMsg(res.error || "Failed to save currency settings.");
      }
    });
  };

  const counts: Record<TabKey, number> = {
    activity: initialActivityTypes.length,
    leave: initialLeaveTypes.length,
    currency: initialCurrencies.length,
  };

  const addHandlers: Record<TabKey, () => void> = {
    activity: openAddActivity,
    leave: openAddLeave,
    currency: openAddCurrency,
  };

  const addLabels: Record<TabKey, string> = {
    activity: "Add Activity",
    leave: "Add Leave Type",
    currency: "Add Currency",
  };

  const activeMeta = TABS.find((t) => t.key === activeTab)!;
  const DialogIcon = activeMeta.icon;

  const dialogTitle =
    activeTab === "activity"
      ? editActivityId
        ? "Edit activity type"
        : "Add activity type"
      : activeTab === "leave"
      ? editLeaveId
        ? "Edit leave type"
        : "Add leave type"
      : editCurrencyId
      ? "Edit currency"
      : "Add currency";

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

      {/* ACTIVITY TYPES PANEL */}
      {activeTab === "activity" && (
        <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40 hover:bg-muted/40">
                  <TableHead className={headCls}>Code</TableHead>
                  <TableHead className={headCls}>Activity</TableHead>
                  <TableHead className={headCls}>Billing</TableHead>
                  <TableHead className={headCls}>Status</TableHead>
                  <TableHead className={cn(headCls, "text-right")}>
                    Actions
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {initialActivityTypes.length === 0 ? (
                  <EmptyRow colSpan={5} label="No activity types yet." />
                ) : (
                  initialActivityTypes.map((act) => (
                    <TableRow key={act.id} className="border-border">
                      <TableCell className="font-clock text-xs font-medium uppercase tracking-[0.08em] text-foreground">
                        {act.code}
                      </TableCell>
                      <TableCell>
                        <div className="font-medium text-foreground">
                          {act.name}
                        </div>
                        {act.description && (
                          <div className="text-xs text-muted-foreground">
                            {act.description}
                          </div>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className={cn(
                            act.billingType === "BILLABLE"
                              ? "border-primary/30 bg-primary/10 text-primary"
                              : "border-border bg-muted text-muted-foreground"
                          )}
                        >
                          {act.billingType === "BILLABLE"
                            ? "Billable"
                            : "Non-billable"}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <StatusBadge active={act.isActive} />
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openEditActivity(act)}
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

      {/* LEAVE TYPES PANEL */}
      {activeTab === "leave" && (
        <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40 hover:bg-muted/40">
                  <TableHead className={headCls}>Code</TableHead>
                  <TableHead className={headCls}>Leave</TableHead>
                  <TableHead className={headCls}>Country</TableHead>
                  <TableHead className={headCls}>Type</TableHead>
                  <TableHead className={headCls}>Status</TableHead>
                  <TableHead className={cn(headCls, "text-right")}>
                    Actions
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {initialLeaveTypes.length === 0 ? (
                  <EmptyRow colSpan={6} label="No leave types yet." />
                ) : (
                  initialLeaveTypes.map((leave) => (
                    <TableRow key={leave.id} className="border-border">
                      <TableCell className="font-clock text-xs font-medium uppercase tracking-[0.08em] text-foreground">
                        {leave.code}
                      </TableCell>
                      <TableCell>
                        <div className="font-medium text-foreground">
                          {leave.name}
                        </div>
                        {leave.description && (
                          <div className="text-xs text-muted-foreground">
                            {leave.description}
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {leave.country?.name || "—"}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className={cn(
                            leave.isPaid
                              ? "border-success/30 bg-success/10 text-success"
                              : "border-warning/30 bg-warning/10 text-warning"
                          )}
                        >
                          {leave.isPaid ? "Paid" : "Unpaid"}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <StatusBadge active={leave.isActive} />
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openEditLeave(leave)}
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

      {/* CURRENCIES PANEL */}
      {activeTab === "currency" && (
        <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40 hover:bg-muted/40">
                  <TableHead className={headCls}>Symbol</TableHead>
                  <TableHead className={headCls}>Code</TableHead>
                  <TableHead className={headCls}>Currency</TableHead>
                  <TableHead className={headCls}>Exchange Rate</TableHead>
                  <TableHead className={headCls}>Status</TableHead>
                  <TableHead className={cn(headCls, "text-right")}>
                    Actions
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {initialCurrencies.length === 0 ? (
                  <EmptyRow colSpan={6} label="No currencies yet." />
                ) : (
                  initialCurrencies.map((cur) => (
                    <TableRow key={cur.id} className="border-border">
                      <TableCell className="font-display text-base font-semibold text-primary">
                        {cur.symbol}
                      </TableCell>
                      <TableCell className="font-clock text-xs font-medium uppercase tracking-[0.08em] text-foreground">
                        {cur.code}
                      </TableCell>
                      <TableCell className="font-medium text-foreground">
                        {cur.name}
                      </TableCell>
                      <TableCell className="font-clock text-xs text-muted-foreground">
                        1 USD = {Number(cur.exchangeRate)} {cur.code}
                      </TableCell>
                      <TableCell>
                        <StatusBadge active={cur.isActive} />
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openEditCurrency(cur)}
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

      {/* COMBINED MODAL */}
      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 font-display">
              <DialogIcon className="size-5 text-primary" />
              {dialogTitle}
            </DialogTitle>
            <DialogDescription>
              {activeTab === "activity" &&
                "Billing type is inherited by every timesheet entry of this activity."}
              {activeTab === "leave" &&
                "Leave codes are scoped to an operating country."}
              {activeTab === "currency" &&
                "Exchange rates are expressed relative to 1 USD."}
            </DialogDescription>
          </DialogHeader>

          {/* Activity form */}
          {activeTab === "activity" && (
            <form onSubmit={handleActivitySubmit} className="space-y-4">
              <div className="space-y-1.5">
                <Label className={fieldLabel}>Activity Code *</Label>
                <Input
                  required
                  value={activityForm.code}
                  onChange={(e) =>
                    setActivityForm((p) => ({ ...p, code: e.target.value }))
                  }
                  placeholder="DEV, MEET"
                />
              </div>
              <div className="space-y-1.5">
                <Label className={fieldLabel}>Name *</Label>
                <Input
                  required
                  value={activityForm.name}
                  onChange={(e) =>
                    setActivityForm((p) => ({ ...p, name: e.target.value }))
                  }
                  placeholder="Development, Client Meeting"
                />
              </div>
              <div className="space-y-1.5">
                <Label className={fieldLabel}>Billing Type</Label>
                <Select
                  value={activityForm.billingType}
                  onValueChange={(v) =>
                    setActivityForm((p) => ({ ...p, billingType: v }))
                  }
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="BILLABLE">Billable</SelectItem>
                    <SelectItem value="NON_BILLABLE">Non-Billable</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className={fieldLabel}>Description</Label>
                <Textarea
                  value={activityForm.description}
                  onChange={(e) =>
                    setActivityForm((p) => ({
                      ...p,
                      description: e.target.value,
                    }))
                  }
                  rows={2}
                />
              </div>
              <ActiveToggle
                checked={activityForm.isActive}
                onChange={(v) =>
                  setActivityForm((p) => ({ ...p, isActive: v }))
                }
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
                  Save Activity
                </Button>
              </DialogFooter>
            </form>
          )}

          {/* Leave form */}
          {activeTab === "leave" && (
            <form onSubmit={handleLeaveSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <Label className={fieldLabel}>Leave Code *</Label>
                <Input
                  required
                  value={leaveForm.code}
                  onChange={(e) =>
                    setLeaveForm((p) => ({ ...p, code: e.target.value }))
                  }
                  placeholder="EL, SL, CL"
                />
              </div>
              <div className="space-y-1.5">
                <Label className={fieldLabel}>Name *</Label>
                <Input
                  required
                  value={leaveForm.name}
                  onChange={(e) =>
                    setLeaveForm((p) => ({ ...p, name: e.target.value }))
                  }
                  placeholder="Earned Leave, Sick Leave"
                />
              </div>
              <div className="space-y-1.5">
                <Label className={fieldLabel}>Operating Country *</Label>
                <Select
                  value={leaveForm.countryId}
                  onValueChange={(v) =>
                    setLeaveForm((p) => ({ ...p, countryId: v }))
                  }
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Select country" />
                  </SelectTrigger>
                  <SelectContent>
                    {countries.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex flex-wrap gap-x-6 gap-y-2">
                <ActiveToggle
                  label="Paid leave"
                  checked={leaveForm.isPaid}
                  onChange={(v) => setLeaveForm((p) => ({ ...p, isPaid: v }))}
                />
                <ActiveToggle
                  checked={leaveForm.isActive}
                  onChange={(v) => setLeaveForm((p) => ({ ...p, isActive: v }))}
                />
              </div>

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
                  Save Leave
                </Button>
              </DialogFooter>
            </form>
          )}

          {/* Currency form */}
          {activeTab === "currency" && (
            <form onSubmit={handleCurrencySubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label className={fieldLabel}>Currency Code *</Label>
                  <Input
                    required
                    value={currencyForm.code}
                    onChange={(e) =>
                      setCurrencyForm((p) => ({ ...p, code: e.target.value }))
                    }
                    placeholder="USD, INR"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className={fieldLabel}>Symbol *</Label>
                  <Input
                    required
                    value={currencyForm.symbol}
                    onChange={(e) =>
                      setCurrencyForm((p) => ({ ...p, symbol: e.target.value }))
                    }
                    placeholder="$, ₹"
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label className={fieldLabel}>Name *</Label>
                <Input
                  required
                  value={currencyForm.name}
                  onChange={(e) =>
                    setCurrencyForm((p) => ({ ...p, name: e.target.value }))
                  }
                  placeholder="US Dollar, Indian Rupee"
                />
              </div>
              <div className="space-y-1.5">
                <Label className={fieldLabel}>Exchange Rate (to 1 USD) *</Label>
                <Input
                  type="number"
                  step="0.0001"
                  required
                  value={currencyForm.exchangeRate}
                  onChange={(e) =>
                    setCurrencyForm((p) => ({
                      ...p,
                      exchangeRate: parseFloat(e.target.value) || 1.0,
                    }))
                  }
                />
              </div>
              <ActiveToggle
                checked={currencyForm.isActive}
                onChange={(v) =>
                  setCurrencyForm((p) => ({ ...p, isActive: v }))
                }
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
                  Save Currency
                </Button>
              </DialogFooter>
            </form>
          )}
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
  label = "Mark as active",
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label?: string;
}) {
  return (
    <label className="flex w-fit cursor-pointer select-none items-center gap-2.5">
      <Checkbox
        checked={checked}
        onCheckedChange={(c) => onChange(c === true)}
      />
      <span className="text-sm font-medium text-foreground">{label}</span>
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
