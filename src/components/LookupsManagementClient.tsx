"use client";

import React, { useState, useTransition } from "react";
import {
  upsertLeaveType,
  upsertCurrency,
  upsertShiftOption,
  upsertLocationOption,
  upsertCategoryOption,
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
  initialLeaveTypes: any[];
  initialCurrencies: any[];
  countries: any[];
  initialShifts?: any[];
  initialLocations?: any[];
  initialCategories?: any[];
}

type TabKey = "leave" | "currency" | "shift" | "location" | "category";

const fieldLabel =
  "font-clock text-[0.6rem] uppercase tracking-[0.16em] text-muted-foreground";

const headCls =
  "font-clock text-[0.62rem] uppercase tracking-[0.14em] text-muted-foreground";

const TABS: { key: TabKey; label: string; icon: typeof ListChecks }[] = [
  { key: "leave", label: "Leave Types", icon: Heart },
  { key: "currency", label: "Currencies", icon: Coins },
  { key: "shift", label: "Shifts", icon: ListChecks },
  { key: "location", label: "Locations", icon: ListChecks },
  { key: "category", label: "Categories", icon: ListChecks },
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
  initialLeaveTypes,
  initialCurrencies,
  countries,
  initialShifts = [],
  initialLocations = [],
  initialCategories = [],
}: LookupsManagementClientProps) {
  const [activeTab, setActiveTab] = useState<TabKey>("leave");
  const [isPending, startTransition] = useTransition();

  // Modal control
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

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

  // Shift Form
  const [editShiftId, setEditShiftId] = useState<string | null>(null);
  const [shiftForm, setShiftForm] = useState({
    code: "",
    name: "",
    isActive: true,
  });

  // Location Form
  const [editLocationId, setEditLocationId] = useState<string | null>(null);
  const [locationForm, setLocationForm] = useState({
    code: "",
    name: "",
    isActive: true,
  });

  // Category Form
  const [editCategoryId, setEditCategoryId] = useState<string | null>(null);
  const [categoryForm, setCategoryForm] = useState({
    code: "",
    name: "",
    isActive: true,
  });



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

  const openAddShift = () => {
    setEditShiftId(null);
    setShiftForm({ code: "", name: "", isActive: true });
    setErrorMsg("");
    setSuccessMsg("");
    setIsModalOpen(true);
  };

  const openEditShift = (item: any) => {
    setEditShiftId(item.id);
    setShiftForm({ code: item.code, name: item.name, isActive: item.isActive });
    setErrorMsg("");
    setSuccessMsg("");
    setIsModalOpen(true);
  };

  const openAddLocation = () => {
    setEditLocationId(null);
    setLocationForm({ code: "", name: "", isActive: true });
    setErrorMsg("");
    setSuccessMsg("");
    setIsModalOpen(true);
  };

  const openEditLocation = (item: any) => {
    setEditLocationId(item.id);
    setLocationForm({ code: item.code, name: item.name, isActive: item.isActive });
    setErrorMsg("");
    setSuccessMsg("");
    setIsModalOpen(true);
  };

  const openAddCategory = () => {
    setEditCategoryId(null);
    setCategoryForm({ code: "", name: "", isActive: true });
    setErrorMsg("");
    setSuccessMsg("");
    setIsModalOpen(true);
  };

  const openEditCategory = (item: any) => {
    setEditCategoryId(item.id);
    setCategoryForm({ code: item.code, name: item.name, isActive: item.isActive });
    setErrorMsg("");
    setSuccessMsg("");
    setIsModalOpen(true);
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

  const handleShiftSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");

    if (!shiftForm.code || !shiftForm.name) {
      setErrorMsg("Code and name are required.");
      return;
    }

    startTransition(async () => {
      const res = await upsertShiftOption({
        id: editShiftId || undefined,
        ...shiftForm,
      });

      if (res.success) {
        setSuccessMsg("Shift option saved successfully!");
        setTimeout(() => {
          setIsModalOpen(false);
          window.location.reload();
        }, 1000);
      } else {
        setErrorMsg(res.error || "Failed to save shift option.");
      }
    });
  };

  const handleLocationSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");

    if (!locationForm.code || !locationForm.name) {
      setErrorMsg("Code and name are required.");
      return;
    }

    startTransition(async () => {
      const res = await upsertLocationOption({
        id: editLocationId || undefined,
        ...locationForm,
      });

      if (res.success) {
        setSuccessMsg("Location option saved successfully!");
        setTimeout(() => {
          setIsModalOpen(false);
          window.location.reload();
        }, 1000);
      } else {
        setErrorMsg(res.error || "Failed to save location option.");
      }
    });
  };

  const handleCategorySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");

    if (!categoryForm.code || !categoryForm.name) {
      setErrorMsg("Code and name are required.");
      return;
    }

    startTransition(async () => {
      const res = await upsertCategoryOption({
        id: editCategoryId || undefined,
        ...categoryForm,
      });

      if (res.success) {
        setSuccessMsg("Category option saved successfully!");
        setTimeout(() => {
          setIsModalOpen(false);
          window.location.reload();
        }, 1000);
      } else {
        setErrorMsg(res.error || "Failed to save category option.");
      }
    });
  };

  const counts: Record<TabKey, number> = {
    leave: initialLeaveTypes.length,
    currency: initialCurrencies.length,
    shift: initialShifts.length,
    location: initialLocations.length,
    category: initialCategories.length,
  };

  const addHandlers: Record<TabKey, () => void> = {
    leave: openAddLeave,
    currency: openAddCurrency,
    shift: openAddShift,
    location: openAddLocation,
    category: openAddCategory,
  };

  const addLabels: Record<TabKey, string> = {
    leave: "Add Leave Type",
    currency: "Add Currency",
    shift: "Add Shift",
    location: "Add Location",
    category: "Add Category",
  };

  const activeMeta = TABS.find((t) => t.key === activeTab)!;
  const DialogIcon = activeMeta.icon;

  const dialogTitle =
    activeTab === "leave"
      ? editLeaveId
        ? "Edit leave type"
        : "Add leave type"
      : activeTab === "currency"
      ? editCurrencyId
        ? "Edit currency"
        : "Add currency"
      : activeTab === "shift"
      ? editShiftId
        ? "Edit shift option"
        : "Add shift option"
      : activeTab === "location"
      ? editLocationId
        ? "Edit location option"
        : "Add location option"
      : editCategoryId
      ? "Edit category option"
      : "Add category option";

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

      {/* SHIFTS PANEL */}
      {activeTab === "shift" && (
        <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40 hover:bg-muted/40">
                  <TableHead className={headCls}>Code</TableHead>
                  <TableHead className={headCls}>Name</TableHead>
                  <TableHead className={headCls}>Status</TableHead>
                  <TableHead className={cn(headCls, "text-right")}>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {initialShifts.length === 0 ? (
                  <EmptyRow colSpan={4} label="No shifts yet." />
                ) : (
                  initialShifts.map((s) => (
                    <TableRow key={s.id} className="border-border">
                      <TableCell className="font-clock text-xs font-semibold uppercase tracking-[0.08em] text-foreground">
                        {s.code}
                      </TableCell>
                      <TableCell className="font-medium text-foreground">
                        {s.name}
                      </TableCell>
                      <TableCell>
                        <StatusBadge active={s.isActive} />
                      </TableCell>
                      <TableCell className="text-right">
                        <Button variant="outline" size="sm" onClick={() => openEditShift(s)}>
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

      {/* LOCATIONS PANEL */}
      {activeTab === "location" && (
        <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40 hover:bg-muted/40">
                  <TableHead className={headCls}>Code</TableHead>
                  <TableHead className={headCls}>Name</TableHead>
                  <TableHead className={headCls}>Status</TableHead>
                  <TableHead className={cn(headCls, "text-right")}>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {initialLocations.length === 0 ? (
                  <EmptyRow colSpan={4} label="No locations yet." />
                ) : (
                  initialLocations.map((l) => (
                    <TableRow key={l.id} className="border-border">
                      <TableCell className="font-clock text-xs font-semibold uppercase tracking-[0.08em] text-foreground">
                        {l.code}
                      </TableCell>
                      <TableCell className="font-medium text-foreground">
                        {l.name}
                      </TableCell>
                      <TableCell>
                        <StatusBadge active={l.isActive} />
                      </TableCell>
                      <TableCell className="text-right">
                        <Button variant="outline" size="sm" onClick={() => openEditLocation(l)}>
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

      {/* CATEGORIES PANEL */}
      {activeTab === "category" && (
        <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40 hover:bg-muted/40">
                  <TableHead className={headCls}>Code</TableHead>
                  <TableHead className={headCls}>Name</TableHead>
                  <TableHead className={headCls}>Status</TableHead>
                  <TableHead className={cn(headCls, "text-right")}>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {initialCategories.length === 0 ? (
                  <EmptyRow colSpan={4} label="No categories yet." />
                ) : (
                  initialCategories.map((c) => (
                    <TableRow key={c.id} className="border-border">
                      <TableCell className="font-clock text-xs font-semibold uppercase tracking-[0.08em] text-foreground">
                        {c.code}
                      </TableCell>
                      <TableCell className="font-medium text-foreground">
                        {c.name}
                      </TableCell>
                      <TableCell>
                        <StatusBadge active={c.isActive} />
                      </TableCell>
                      <TableCell className="text-right">
                        <Button variant="outline" size="sm" onClick={() => openEditCategory(c)}>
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
              {activeTab === "leave" &&
                "Leave codes are scoped to an operating country."}
              {activeTab === "currency" &&
                "Exchange rates are expressed relative to 1 USD."}
            </DialogDescription>
          </DialogHeader>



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

          {/* Shift form */}
          {activeTab === "shift" && (
            <form onSubmit={handleShiftSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <Label className={fieldLabel}>Shift Code *</Label>
                <Input
                  required
                  value={shiftForm.code}
                  onChange={(e) =>
                    setShiftForm((p) => ({ ...p, code: e.target.value.toUpperCase() }))
                  }
                  placeholder="DAY, NIGHT"
                />
              </div>
              <div className="space-y-1.5">
                <Label className={fieldLabel}>Shift Name *</Label>
                <Input
                  required
                  value={shiftForm.name}
                  onChange={(e) =>
                    setShiftForm((p) => ({ ...p, name: e.target.value }))
                  }
                  placeholder="Day Shift, Night Shift"
                />
              </div>
              <ActiveToggle
                checked={shiftForm.isActive}
                onChange={(v) =>
                  setShiftForm((p) => ({ ...p, isActive: v }))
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
                  Save Shift
                </Button>
              </DialogFooter>
            </form>
          )}

          {/* Location form */}
          {activeTab === "location" && (
            <form onSubmit={handleLocationSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <Label className={fieldLabel}>Location Code *</Label>
                <Input
                  required
                  value={locationForm.code}
                  onChange={(e) =>
                    setLocationForm((p) => ({ ...p, code: e.target.value.toUpperCase() }))
                  }
                  placeholder="OFFSHORE, ONSITE"
                />
              </div>
              <div className="space-y-1.5">
                <Label className={fieldLabel}>Location Name *</Label>
                <Input
                  required
                  value={locationForm.name}
                  onChange={(e) =>
                    setLocationForm((p) => ({ ...p, name: e.target.value }))
                  }
                  placeholder="Offshore, Onsite"
                />
              </div>
              <ActiveToggle
                checked={locationForm.isActive}
                onChange={(v) =>
                  setLocationForm((p) => ({ ...p, isActive: v }))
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
                  Save Location
                </Button>
              </DialogFooter>
            </form>
          )}

          {/* Category form */}
          {activeTab === "category" && (
            <form onSubmit={handleCategorySubmit} className="space-y-4">
              <div className="space-y-1.5">
                <Label className={fieldLabel}>Category Code *</Label>
                <Input
                  required
                  value={categoryForm.code}
                  onChange={(e) =>
                    setCategoryForm((p) => ({ ...p, code: e.target.value.toUpperCase() }))
                  }
                  placeholder="BENCH, PROJECT_DELIVERY"
                />
              </div>
              <div className="space-y-1.5">
                <Label className={fieldLabel}>Category Name *</Label>
                <Input
                  required
                  value={categoryForm.name}
                  onChange={(e) =>
                    setCategoryForm((p) => ({ ...p, name: e.target.value }))
                  }
                  placeholder="Bench, Project Delivery"
                />
              </div>
              <ActiveToggle
                checked={categoryForm.isActive}
                onChange={(v) =>
                  setCategoryForm((p) => ({ ...p, isActive: v }))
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
                  Save Category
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
