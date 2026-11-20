"use client";

import React, { useState, useTransition, useMemo } from "react";
import { useRouter } from "next/navigation";
import ProjectRolesClient from "./ProjectRolesClient";
import BillingModelsClient from "./billing-models/BillingModelsClient";
import type { EnrichedBillingModel } from "@/lib/billing-models/rules";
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
  Scale,
  Heart,
  Coins,
  CheckCircle2,
  Search,
  Download,
  LayoutGrid,
  Table as TableIcon,
  X,
  AlertCircle,
  Globe2,
  SlidersHorizontal,
  MapPin,
  Clock,
  Layers,
  Power,
  ShieldCheck,
  Building2,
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
import type {
  EnrichedLeaveType,
  EnrichedCurrency,
  EnrichedCountryOption,
  EnrichedShiftOption,
  EnrichedLocationOption,
  EnrichedCategoryOption,
  LookupTabKey,
} from "@/lib/lookups/rules";
import type { EnrichedProjectRole } from "@/lib/project-roles/rules";

interface LookupsManagementClientProps {
  initialProjectRoles?: EnrichedProjectRole[];
  initialBillingModels?: EnrichedBillingModel[];
  initialSection?: LookupTabKey;
  initialLeaveTypes: EnrichedLeaveType[];
  initialCurrencies: EnrichedCurrency[];
  countries: EnrichedCountryOption[];
  initialShifts?: EnrichedShiftOption[];
  initialLocations?: EnrichedLocationOption[];
  initialCategories?: EnrichedCategoryOption[];
}

const TABS: {
  key: LookupTabKey;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { key: "leave", label: "Leave Types", icon: Heart },
  { key: "currency", label: "Currencies", icon: Coins },
  { key: "shift", label: "Shifts", icon: Clock },
  { key: "location", label: "Locations", icon: MapPin },
  { key: "category", label: "Categories", icon: Layers },
  { key: "projectRole", label: "Project Roles", icon: ListChecks },
  { key: "billingModel", label: "Billing Models", icon: Scale },
];

/** Tabs that render their own self-contained management component. */
const SELF_MANAGED_TABS: ReadonlySet<LookupTabKey> = new Set(["projectRole", "billingModel"]);

/** RFC 4180 CSV cell formatter with formula injection defense */
function csvCell(val: unknown): string {
  if (val === null || val === undefined) return '""';
  let str = String(val);
  if (/^[=\+\-\@\t\r]/.test(str)) {
    str = "'" + str;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

export default function LookupsManagementClient({
  initialLeaveTypes,
  initialCurrencies,
  countries,
  initialShifts = [],
  initialLocations = [],
  initialCategories = [],
  initialProjectRoles = [],
  initialBillingModels = [],
  initialSection = "leave",
}: LookupsManagementClientProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<LookupTabKey>(initialSection);
  const [isPending, startTransition] = useTransition();

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "INACTIVE">("ALL");
  const [viewMode, setViewMode] = useState<"table" | "cards">("table");

  // Local state for instant updates
  const [leaveTypes, setLeaveTypes] = useState<EnrichedLeaveType[]>(initialLeaveTypes);
  const [currencies, setCurrencies] = useState<EnrichedCurrency[]>(initialCurrencies);
  const [shifts, setShifts] = useState<EnrichedShiftOption[]>(initialShifts);
  const [locations, setLocations] = useState<EnrichedLocationOption[]>(initialLocations);
  const [categories, setCategories] = useState<EnrichedCategoryOption[]>(initialCategories);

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

  // Destructive Confirmation Dialog State
  const [statusConfirmItem, setStatusConfirmItem] = useState<{
    tab: LookupTabKey;
    id: string;
    code: string;
    name: string;
    isActive: boolean;
  } | null>(null);

  // ──────────────────────────────────────────────────────────────────────────
  //  Modal Openers
  // ──────────────────────────────────────────────────────────────────────────
  const openAddModal = () => {
    setErrorMsg("");
    setSuccessMsg("");
    if (activeTab === "leave") {
      setEditLeaveId(null);
      setLeaveForm({
        code: "",
        name: "",
        description: "",
        countryId: countries[0]?.id || "",
        isPaid: true,
        isActive: true,
      });
    } else if (activeTab === "currency") {
      setEditCurrencyId(null);
      setCurrencyForm({
        code: "",
        name: "",
        symbol: "",
        exchangeRate: 1.0,
        isActive: true,
      });
    } else if (activeTab === "shift") {
      setEditShiftId(null);
      setShiftForm({ code: "", name: "", isActive: true });
    } else if (activeTab === "location") {
      setEditLocationId(null);
      setLocationForm({ code: "", name: "", isActive: true });
    } else if (activeTab === "category") {
      setEditCategoryId(null);
      setCategoryForm({ code: "", name: "", isActive: true });
    }
    setIsModalOpen(true);
  };

  const openEditLeave = (leave: EnrichedLeaveType) => {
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

  const openEditCurrency = (cur: EnrichedCurrency) => {
    setEditCurrencyId(cur.id);
    setCurrencyForm({
      code: cur.code,
      name: cur.name,
      symbol: cur.symbol,
      exchangeRate: cur.exchangeRate,
      isActive: cur.isActive,
    });
    setErrorMsg("");
    setSuccessMsg("");
    setIsModalOpen(true);
  };

  const openEditShift = (item: EnrichedShiftOption) => {
    setEditShiftId(item.id);
    setShiftForm({ code: item.code, name: item.name, isActive: item.isActive });
    setErrorMsg("");
    setSuccessMsg("");
    setIsModalOpen(true);
  };

  const openEditLocation = (item: EnrichedLocationOption) => {
    setEditLocationId(item.id);
    setLocationForm({ code: item.code, name: item.name, isActive: item.isActive });
    setErrorMsg("");
    setSuccessMsg("");
    setIsModalOpen(true);
  };

  const openEditCategory = (item: EnrichedCategoryOption) => {
    setEditCategoryId(item.id);
    setCategoryForm({ code: item.code, name: item.name, isActive: item.isActive });
    setErrorMsg("");
    setSuccessMsg("");
    setIsModalOpen(true);
  };

  // ──────────────────────────────────────────────────────────────────────────
  //  Form Submit Handlers (Server Actions + router.refresh)
  // ──────────────────────────────────────────────────────────────────────────
  const handleLeaveSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");

    if (!leaveForm.code.trim() || !leaveForm.name.trim()) {
      setErrorMsg("Code and name are required.");
      return;
    }

    startTransition(async () => {
      const res = await upsertLeaveType({
        id: editLeaveId || undefined,
        ...leaveForm,
        code: leaveForm.code.trim().toUpperCase(),
      });

      if (res.success) {
        setIsModalOpen(false);
        setSuccessMsg(
          editLeaveId
            ? `Leave type "${leaveForm.name}" updated successfully.`
            : `Leave type "${leaveForm.name}" created successfully.`
        );
        router.refresh();
      } else {
        setErrorMsg(res.error || "Failed to save leave type.");
      }
    });
  };

  const handleCurrencySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");

    if (!currencyForm.code.trim() || !currencyForm.name.trim() || !currencyForm.symbol.trim()) {
      setErrorMsg("Code, name, and symbol are required.");
      return;
    }

    startTransition(async () => {
      const res = await upsertCurrency({
        id: editCurrencyId || undefined,
        ...currencyForm,
        code: currencyForm.code.trim().toUpperCase(),
      });

      if (res.success) {
        setIsModalOpen(false);
        setSuccessMsg(
          editCurrencyId
            ? `Currency "${currencyForm.code}" updated successfully.`
            : `Currency "${currencyForm.code}" created successfully.`
        );
        router.refresh();
      } else {
        setErrorMsg(res.error || "Failed to save currency settings.");
      }
    });
  };

  const handleShiftSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");

    if (!shiftForm.code.trim() || !shiftForm.name.trim()) {
      setErrorMsg("Code and name are required.");
      return;
    }

    startTransition(async () => {
      const res = await upsertShiftOption({
        id: editShiftId || undefined,
        ...shiftForm,
        code: shiftForm.code.trim().toUpperCase(),
      });

      if (res.success) {
        setIsModalOpen(false);
        setSuccessMsg(
          editShiftId
            ? `Shift option "${shiftForm.name}" updated successfully.`
            : `Shift option "${shiftForm.name}" created successfully.`
        );
        router.refresh();
      } else {
        setErrorMsg(res.error || "Failed to save shift option.");
      }
    });
  };

  const handleLocationSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");

    if (!locationForm.code.trim() || !locationForm.name.trim()) {
      setErrorMsg("Code and name are required.");
      return;
    }

    startTransition(async () => {
      const res = await upsertLocationOption({
        id: editLocationId || undefined,
        ...locationForm,
        code: locationForm.code.trim().toUpperCase(),
      });

      if (res.success) {
        setIsModalOpen(false);
        setSuccessMsg(
          editLocationId
            ? `Location option "${locationForm.name}" updated successfully.`
            : `Location option "${locationForm.name}" created successfully.`
        );
        router.refresh();
      } else {
        setErrorMsg(res.error || "Failed to save location option.");
      }
    });
  };

  const handleCategorySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");

    if (!categoryForm.code.trim() || !categoryForm.name.trim()) {
      setErrorMsg("Code and name are required.");
      return;
    }

    startTransition(async () => {
      const res = await upsertCategoryOption({
        id: editCategoryId || undefined,
        ...categoryForm,
        code: categoryForm.code.trim().toUpperCase(),
      });

      if (res.success) {
        setIsModalOpen(false);
        setSuccessMsg(
          editCategoryId
            ? `Category option "${categoryForm.name}" updated successfully.`
            : `Category option "${categoryForm.name}" created successfully.`
        );
        router.refresh();
      } else {
        setErrorMsg(res.error || "Failed to save category option.");
      }
    });
  };

  // Status Toggle Confirmation Executer
  const confirmToggleStatus = () => {
    if (!statusConfirmItem) return;
    const { tab, id, code, name, isActive } = statusConfirmItem;
    const targetStatus = !isActive;

    startTransition(async () => {
      let res: { success: boolean; error?: string } = { success: false };

      if (tab === "leave") {
        const leave = leaveTypes.find((l) => l.id === id);
        if (leave) {
          res = await upsertLeaveType({
            id: leave.id,
            code: leave.code,
            name: leave.name,
            description: leave.description || "",
            countryId: leave.countryId,
            isPaid: leave.isPaid,
            isActive: targetStatus,
          });
        }
      } else if (tab === "currency") {
        const cur = currencies.find((c) => c.id === id);
        if (cur) {
          res = await upsertCurrency({
            id: cur.id,
            code: cur.code,
            name: cur.name,
            symbol: cur.symbol,
            exchangeRate: cur.exchangeRate,
            isActive: targetStatus,
          });
        }
      } else if (tab === "shift") {
        const s = shifts.find((x) => x.id === id);
        if (s) {
          res = await upsertShiftOption({
            id: s.id,
            code: s.code,
            name: s.name,
            isActive: targetStatus,
          });
        }
      } else if (tab === "location") {
        const loc = locations.find((x) => x.id === id);
        if (loc) {
          res = await upsertLocationOption({
            id: loc.id,
            code: loc.code,
            name: loc.name,
            isActive: targetStatus,
          });
        }
      } else if (tab === "category") {
        const cat = categories.find((x) => x.id === id);
        if (cat) {
          res = await upsertCategoryOption({
            id: cat.id,
            code: cat.code,
            name: cat.name,
            isActive: targetStatus,
          });
        }
      }

      if (res.success) {
        setStatusConfirmItem(null);
        setSuccessMsg(
          `${name} (${code}) ${targetStatus ? "reactivated" : "deactivated"} successfully.`
        );
        router.refresh();
      } else {
        setErrorMsg(res.error || "Failed to update status.");
      }
    });
  };

  // ──────────────────────────────────────────────────────────────────────────
  //  Filtered Lists for Active Tab
  // ──────────────────────────────────────────────────────────────────────────
  const filteredLeaveTypes = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return leaveTypes.filter((l) => {
      if (statusFilter === "ACTIVE" && !l.isActive) return false;
      if (statusFilter === "INACTIVE" && l.isActive) return false;
      if (!q) return true;
      return (
        l.code.toLowerCase().includes(q) ||
        l.name.toLowerCase().includes(q) ||
        l.country.name.toLowerCase().includes(q) ||
        l.country.code.toLowerCase().includes(q) ||
        (l.description?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [leaveTypes, searchQuery, statusFilter]);

  const filteredCurrencies = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return currencies.filter((c) => {
      if (statusFilter === "ACTIVE" && !c.isActive) return false;
      if (statusFilter === "INACTIVE" && c.isActive) return false;
      if (!q) return true;
      return (
        c.code.toLowerCase().includes(q) ||
        c.name.toLowerCase().includes(q) ||
        c.symbol.toLowerCase().includes(q)
      );
    });
  }, [currencies, searchQuery, statusFilter]);

  const filteredShifts = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return shifts.filter((s) => {
      if (statusFilter === "ACTIVE" && !s.isActive) return false;
      if (statusFilter === "INACTIVE" && s.isActive) return false;
      if (!q) return true;
      return (
        s.code.toLowerCase().includes(q) ||
        s.name.toLowerCase().includes(q)
      );
    });
  }, [shifts, searchQuery, statusFilter]);

  const filteredLocations = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return locations.filter((loc) => {
      if (statusFilter === "ACTIVE" && !loc.isActive) return false;
      if (statusFilter === "INACTIVE" && loc.isActive) return false;
      if (!q) return true;
      return (
        loc.code.toLowerCase().includes(q) ||
        loc.name.toLowerCase().includes(q)
      );
    });
  }, [locations, searchQuery, statusFilter]);

  const filteredCategories = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return categories.filter((cat) => {
      if (statusFilter === "ACTIVE" && !cat.isActive) return false;
      if (statusFilter === "INACTIVE" && cat.isActive) return false;
      if (!q) return true;
      return (
        cat.code.toLowerCase().includes(q) ||
        cat.name.toLowerCase().includes(q)
      );
    });
  }, [categories, searchQuery, statusFilter]);

  // CSV Export for active tab
  const handleExportCsv = () => {
    let headers: string[] = [];
    let rows: string[][] = [];
    let filename = `workpilot_${activeTab}_lookups_${new Date().toISOString().split("T")[0]}.csv`;

    if (activeTab === "leave") {
      headers = ["Code", "Name", "Country Code", "Country Name", "Type", "Status", "Description"];
      rows = filteredLeaveTypes.map((l) => [
        csvCell(l.code),
        csvCell(l.name),
        csvCell(l.country.code),
        csvCell(l.country.name),
        csvCell(l.isPaid ? "Paid Leave" : "Unpaid Leave"),
        csvCell(l.isActive ? "ACTIVE" : "INACTIVE"),
        csvCell(l.description || ""),
      ]);
    } else if (activeTab === "currency") {
      headers = ["Currency Code", "Currency Name", "Symbol", "Exchange Rate (to USD)", "Status"];
      rows = filteredCurrencies.map((c) => [
        csvCell(c.code),
        csvCell(c.name),
        csvCell(c.symbol),
        csvCell(c.exchangeRate),
        csvCell(c.isActive ? "ACTIVE" : "INACTIVE"),
      ]);
    } else if (activeTab === "shift") {
      headers = ["Shift Code", "Shift Name", "Status"];
      rows = filteredShifts.map((s) => [
        csvCell(s.code),
        csvCell(s.name),
        csvCell(s.isActive ? "ACTIVE" : "INACTIVE"),
      ]);
    } else if (activeTab === "location") {
      headers = ["Location Code", "Location Name", "Status"];
      rows = filteredLocations.map((l) => [
        csvCell(l.code),
        csvCell(l.name),
        csvCell(l.isActive ? "ACTIVE" : "INACTIVE"),
      ]);
    } else if (activeTab === "category") {
      headers = ["Category Code", "Category Name", "Status"];
      rows = filteredCategories.map((c) => [
        csvCell(c.code),
        csvCell(c.name),
        csvCell(c.isActive ? "ACTIVE" : "INACTIVE"),
      ]);
    }

    if (rows.length === 0) return;

    const csvContent = [headers.join(","), ...rows.map((r) => r.join(","))].join("\r\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  };

  const getActiveTabCount = (tab: LookupTabKey) => {
    switch (tab) {
      case "leave":
        return leaveTypes.length;
      case "currency":
        return currencies.length;
      case "shift":
        return shifts.length;
      case "location":
        return locations.length;
      case "category":
        return categories.length;
      case "projectRole":
        return initialProjectRoles.length;
      case "billingModel":
        return initialBillingModels.length;
    }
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

      {/* ─── Tab Strip: Reference Categories ─── */}
      <div className="flex flex-wrap items-center gap-2 border-b border-border pb-3">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.key;
          const count = getActiveTabCount(tab.key);

          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => {
                setActiveTab(tab.key);
                setSearchQuery("");
                setStatusFilter("ALL");
              }}
              className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition ${
                isActive
                  ? "bg-primary text-primary-foreground shadow-xs font-bold"
                  : "bg-muted/40 text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              <Icon className="size-4" />
              <span>{tab.label}</span>
              <span
                className={`rounded-full px-1.5 py-0.2 text-[10px] font-mono ${
                  isActive
                    ? "bg-primary-foreground/20 text-primary-foreground"
                    : "bg-muted text-muted-foreground"
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* ─── Tab-Specific Controls Bar ─── */}
      {!SELF_MANAGED_TABS.has(activeTab) && (
        <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 shadow-xs lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
            {/* Search Box */}
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground pointer-events-none" />
              <input
                type="text"
                placeholder={`Search ${activeTab} lookups...`}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full rounded-xl border border-input bg-background py-1.5 pl-8 pr-7 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring"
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

            {/* Segmented Status Toggle */}
            <div className="inline-flex rounded-xl border border-border bg-muted/40 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setStatusFilter("ALL")}
                className={`rounded-lg px-2.5 py-1 font-medium transition ${
                  statusFilter === "ALL"
                    ? "bg-background text-foreground shadow-xs font-semibold"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                All
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter("ACTIVE")}
                className={`rounded-lg px-2.5 py-1 font-medium transition ${
                  statusFilter === "ACTIVE"
                    ? "bg-background text-foreground shadow-xs font-semibold"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Active
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter("INACTIVE")}
                className={`rounded-lg px-2.5 py-1 font-medium transition ${
                  statusFilter === "INACTIVE"
                    ? "bg-background text-foreground shadow-xs font-semibold"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Inactive
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* View Mode Toggle */}
            <div className="inline-flex rounded-xl border border-border bg-muted/40 p-0.5">
              <button
                type="button"
                onClick={() => setViewMode("table")}
                className={`rounded-lg p-1.5 transition ${
                  viewMode === "table"
                    ? "bg-background text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
                title="Table view"
              >
                <TableIcon className="size-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode("cards")}
                className={`rounded-lg p-1.5 transition ${
                  viewMode === "cards"
                    ? "bg-background text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
                title="Cards view"
              >
                <LayoutGrid className="size-4" />
              </button>
            </div>

            {/* Export CSV */}
            <Button
              variant="outline"
              size="sm"
              onClick={handleExportCsv}
              className="h-8 gap-1.5 text-xs text-muted-foreground hover:text-foreground"
            >
              <Download className="size-3.5" />
              <span>Export CSV</span>
            </Button>

            {/* Add Item Primary Button */}
            <Button
              size="sm"
              onClick={openAddModal}
              className="h-8 gap-1.5 text-xs shadow-xs"
            >
              <Plus className="size-3.5" />
              <span>
                Add{" "}
                {activeTab === "leave"
                  ? "Leave Type"
                  : activeTab === "currency"
                    ? "Currency"
                    : activeTab === "shift"
                      ? "Shift"
                      : activeTab === "location"
                        ? "Location"
                        : "Category"}
              </span>
            </Button>
          </div>
        </div>
      )}

      {/* ─── TAB CONTENT ─── */}

      {/* 1. Leave Types Tab */}
      {activeTab === "leave" && (
        <div className="space-y-4">
          {viewMode === "table" ? (
            <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-xs">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-border bg-muted/40 font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                    <tr>
                      <th scope="col" className="px-5 py-3.5 font-semibold">
                        Code &amp; Name
                      </th>
                      <th scope="col" className="px-4 py-3.5 font-semibold">
                        Country
                      </th>
                      <th scope="col" className="px-4 py-3.5 font-semibold">
                        Entitlement Type
                      </th>
                      <th scope="col" className="px-4 py-3.5 font-semibold">
                        Status
                      </th>
                      <th scope="col" className="px-4 py-3.5 font-semibold">
                        Description
                      </th>
                      <th scope="col" className="px-5 py-3.5 font-semibold text-right">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {filteredLeaveTypes.map((leave) => (
                      <tr key={leave.id} className="transition hover:bg-muted/30">
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-[10px] font-bold text-primary bg-primary/10 border border-primary/20 rounded px-1.5 py-0.5">
                              {leave.code}
                            </span>
                            <span className="font-semibold text-foreground">
                              {leave.name}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3.5 font-medium text-foreground">
                          <span className="inline-flex items-center gap-1.5">
                            <span className="font-mono text-muted-foreground font-bold">
                              {leave.country.code}
                            </span>
                            <span>{leave.country.name}</span>
                          </span>
                        </td>
                        <td className="px-4 py-3.5">
                          <Badge
                            variant={leave.isPaid ? "default" : "outline"}
                            className="text-[10px] font-medium"
                          >
                            {leave.isPaid ? "Paid Leave" : "Unpaid Leave"}
                          </Badge>
                        </td>
                        <td className="px-4 py-3.5">
                          <Badge
                            variant="outline"
                            className={`text-[10px] font-medium ${
                              leave.isActive
                                ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20"
                                : "bg-muted text-muted-foreground"
                            }`}
                          >
                            {leave.isActive ? "Active" : "Inactive"}
                          </Badge>
                        </td>
                        <td className="px-4 py-3.5 text-muted-foreground max-w-xs truncate">
                          {leave.description || "—"}
                        </td>
                        <td className="px-5 py-3.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5 justify-end">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => openEditLeave(leave)}
                              className="h-7 text-xs"
                            >
                              <Edit2 className="size-3.5 mr-1" />
                              <span>Edit</span>
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() =>
                                setStatusConfirmItem({
                                  tab: "leave",
                                  id: leave.id,
                                  code: leave.code,
                                  name: leave.name,
                                  isActive: leave.isActive,
                                })
                              }
                              className={`h-7 text-xs ${
                                leave.isActive
                                  ? "text-destructive hover:bg-destructive/10"
                                  : "text-emerald-600 hover:bg-emerald-500/10"
                              }`}
                            >
                              <Power className="size-3.5" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredLeaveTypes.map((leave) => (
                <div
                  key={leave.id}
                  className="rounded-2xl border border-border bg-card p-5 shadow-xs space-y-3 hover:border-border/80 transition"
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-[10px] font-bold text-primary bg-primary/10 border border-primary/20 rounded px-1.5 py-0.5">
                          {leave.code}
                        </span>
                        <Badge
                          variant={leave.isPaid ? "default" : "outline"}
                          className="text-[9px]"
                        >
                          {leave.isPaid ? "Paid" : "Unpaid"}
                        </Badge>
                      </div>
                      <h4 className="font-bold text-foreground mt-1.5 text-sm">
                        {leave.name}
                      </h4>
                    </div>

                    <Badge
                      variant="outline"
                      className={`text-[9px] ${
                        leave.isActive
                          ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20"
                          : "bg-muted text-muted-foreground"
                      }`}
                    >
                      {leave.isActive ? "Active" : "Inactive"}
                    </Badge>
                  </div>

                  <p className="text-xs text-muted-foreground line-clamp-2 min-h-8">
                    {leave.description || "No description provided."}
                  </p>

                  <div className="flex items-center justify-between border-t border-border pt-3 text-xs">
                    <span className="text-muted-foreground flex items-center gap-1">
                      <Globe2 className="size-3.5" />
                      <span>{leave.country.name}</span>
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => openEditLeave(leave)}
                      className="h-7 text-xs"
                    >
                      Edit
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 2. Currencies Tab */}
      {activeTab === "currency" && (
        <div className="space-y-4">
          {viewMode === "table" ? (
            <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-xs">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-border bg-muted/40 font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                    <tr>
                      <th scope="col" className="px-5 py-3.5 font-semibold">
                        ISO Code &amp; Name
                      </th>
                      <th scope="col" className="px-4 py-3.5 font-semibold">
                        Symbol
                      </th>
                      <th scope="col" className="px-4 py-3.5 font-semibold text-right">
                        Exchange Rate (vs USD)
                      </th>
                      <th scope="col" className="px-4 py-3.5 font-semibold">
                        Status
                      </th>
                      <th scope="col" className="px-5 py-3.5 font-semibold text-right">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {filteredCurrencies.map((c) => (
                      <tr key={c.id} className="transition hover:bg-muted/30">
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-[10px] font-bold text-primary bg-primary/10 border border-primary/20 rounded px-1.5 py-0.5">
                              {c.code}
                            </span>
                            <span className="font-semibold text-foreground">
                              {c.name}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3.5 font-bold font-mono text-sm text-foreground">
                          {c.symbol}
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono font-bold text-foreground">
                          {c.exchangeRate.toFixed(4)}
                        </td>
                        <td className="px-4 py-3.5">
                          <Badge
                            variant="outline"
                            className={`text-[10px] font-medium ${
                              c.isActive
                                ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20"
                                : "bg-muted text-muted-foreground"
                            }`}
                          >
                            {c.isActive ? "Active" : "Inactive"}
                          </Badge>
                        </td>
                        <td className="px-5 py-3.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5 justify-end">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => openEditCurrency(c)}
                              className="h-7 text-xs"
                            >
                              <Edit2 className="size-3.5 mr-1" />
                              <span>Edit</span>
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() =>
                                setStatusConfirmItem({
                                  tab: "currency",
                                  id: c.id,
                                  code: c.code,
                                  name: c.name,
                                  isActive: c.isActive,
                                })
                              }
                              className={`h-7 text-xs ${
                                c.isActive
                                  ? "text-destructive hover:bg-destructive/10"
                                  : "text-emerald-600 hover:bg-emerald-500/10"
                              }`}
                            >
                              <Power className="size-3.5" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {filteredCurrencies.map((c) => (
                <div
                  key={c.id}
                  className="rounded-2xl border border-border bg-card p-5 shadow-xs space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-primary bg-primary/10 border border-primary/20 rounded px-2 py-0.5">
                      {c.code}
                    </span>
                    <Badge
                      variant="outline"
                      className={`text-[9px] ${
                        c.isActive
                          ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20"
                          : "bg-muted text-muted-foreground"
                      }`}
                    >
                      {c.isActive ? "Active" : "Inactive"}
                    </Badge>
                  </div>
                  <div>
                    <h4 className="font-bold text-foreground text-sm">{c.name}</h4>
                    <p className="font-mono text-2xl font-bold text-foreground mt-1">
                      {c.symbol}
                    </p>
                  </div>
                  <div className="flex items-center justify-between border-t border-border pt-3 text-xs">
                    <span className="text-muted-foreground font-mono">
                      1 USD = {c.exchangeRate}
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => openEditCurrency(c)}
                      className="h-7 text-xs"
                    >
                      Edit
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 3. Shifts Tab */}
      {activeTab === "shift" && (
        <div className="space-y-4">
          <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-border bg-muted/40 font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th scope="col" className="px-5 py-3.5 font-semibold">
                      Shift Code
                    </th>
                    <th scope="col" className="px-4 py-3.5 font-semibold">
                      Shift Name
                    </th>
                    <th scope="col" className="px-4 py-3.5 font-semibold">
                      Status
                    </th>
                    <th scope="col" className="px-5 py-3.5 font-semibold text-right">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {filteredShifts.map((s) => (
                    <tr key={s.id} className="transition hover:bg-muted/30">
                      <td className="px-5 py-3.5">
                        <span className="font-mono text-xs font-bold text-primary bg-primary/10 border border-primary/20 rounded px-2 py-0.5">
                          {s.code}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 font-semibold text-foreground">
                        {s.name}
                      </td>
                      <td className="px-4 py-3.5">
                        <Badge
                          variant="outline"
                          className={`text-[10px] font-medium ${
                            s.isActive
                              ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20"
                              : "bg-muted text-muted-foreground"
                          }`}
                        >
                          {s.isActive ? "Active" : "Inactive"}
                        </Badge>
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5 justify-end">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => openEditShift(s)}
                            className="h-7 text-xs"
                          >
                            <Edit2 className="size-3.5 mr-1" />
                            <span>Edit</span>
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() =>
                              setStatusConfirmItem({
                                tab: "shift",
                                id: s.id,
                                code: s.code,
                                name: s.name,
                                isActive: s.isActive,
                              })
                            }
                            className={`h-7 text-xs ${
                              s.isActive
                                ? "text-destructive hover:bg-destructive/10"
                                : "text-emerald-600 hover:bg-emerald-500/10"
                            }`}
                          >
                            <Power className="size-3.5" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 4. Locations Tab */}
      {activeTab === "location" && (
        <div className="space-y-4">
          <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-border bg-muted/40 font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th scope="col" className="px-5 py-3.5 font-semibold">
                      Location Code
                    </th>
                    <th scope="col" className="px-4 py-3.5 font-semibold">
                      Location Name
                    </th>
                    <th scope="col" className="px-4 py-3.5 font-semibold">
                      Status
                    </th>
                    <th scope="col" className="px-5 py-3.5 font-semibold text-right">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {filteredLocations.map((loc) => (
                    <tr key={loc.id} className="transition hover:bg-muted/30">
                      <td className="px-5 py-3.5">
                        <span className="font-mono text-xs font-bold text-primary bg-primary/10 border border-primary/20 rounded px-2 py-0.5">
                          {loc.code}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 font-semibold text-foreground">
                        {loc.name}
                      </td>
                      <td className="px-4 py-3.5">
                        <Badge
                          variant="outline"
                          className={`text-[10px] font-medium ${
                            loc.isActive
                              ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20"
                              : "bg-muted text-muted-foreground"
                          }`}
                        >
                          {loc.isActive ? "Active" : "Inactive"}
                        </Badge>
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5 justify-end">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => openEditLocation(loc)}
                            className="h-7 text-xs"
                          >
                            <Edit2 className="size-3.5 mr-1" />
                            <span>Edit</span>
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() =>
                              setStatusConfirmItem({
                                tab: "location",
                                id: loc.id,
                                code: loc.code,
                                name: loc.name,
                                isActive: loc.isActive,
                              })
                            }
                            className={`h-7 text-xs ${
                              loc.isActive
                                ? "text-destructive hover:bg-destructive/10"
                                : "text-emerald-600 hover:bg-emerald-500/10"
                            }`}
                          >
                            <Power className="size-3.5" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 5. Categories Tab */}
      {activeTab === "category" && (
        <div className="space-y-4">
          <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-border bg-muted/40 font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th scope="col" className="px-5 py-3.5 font-semibold">
                      Category Code
                    </th>
                    <th scope="col" className="px-4 py-3.5 font-semibold">
                      Category Name
                    </th>
                    <th scope="col" className="px-4 py-3.5 font-semibold">
                      Status
                    </th>
                    <th scope="col" className="px-5 py-3.5 font-semibold text-right">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {filteredCategories.map((cat) => (
                    <tr key={cat.id} className="transition hover:bg-muted/30">
                      <td className="px-5 py-3.5">
                        <span className="font-mono text-xs font-bold text-primary bg-primary/10 border border-primary/20 rounded px-2 py-0.5">
                          {cat.code}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 font-semibold text-foreground">
                        {cat.name}
                      </td>
                      <td className="px-4 py-3.5">
                        <Badge
                          variant="outline"
                          className={`text-[10px] font-medium ${
                            cat.isActive
                              ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20"
                              : "bg-muted text-muted-foreground"
                          }`}
                        >
                          {cat.isActive ? "Active" : "Inactive"}
                        </Badge>
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5 justify-end">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => openEditCategory(cat)}
                            className="h-7 text-xs"
                          >
                            <Edit2 className="size-3.5 mr-1" />
                            <span>Edit</span>
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() =>
                              setStatusConfirmItem({
                                tab: "category",
                                id: cat.id,
                                code: cat.code,
                                name: cat.name,
                                isActive: cat.isActive,
                              })
                            }
                            className={`h-7 text-xs ${
                              cat.isActive
                                ? "text-destructive hover:bg-destructive/10"
                                : "text-emerald-600 hover:bg-emerald-500/10"
                            }`}
                          >
                            <Power className="size-3.5" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 6. Project Roles Tab */}
      {activeTab === "projectRole" && (
        <ProjectRolesClient roles={initialProjectRoles} />
      )}

      {/* 7. Billing Models Tab */}
      {activeTab === "billingModel" && (
        <BillingModelsClient models={initialBillingModels} />
      )}

      {/* ─── Universal Lookup Edit / Create Modal ─── */}
      <Dialog
        open={isModalOpen}
        onOpenChange={(open) => !isPending && setIsModalOpen(open)}
      >
        <DialogContent className="w-[calc(100%-2rem)] sm:max-w-2xl max-h-[88dvh] overflow-y-auto overflow-x-hidden p-6 sm:p-7">
          <DialogHeader className="text-left space-y-1.5">
            <DialogTitle className="text-lg font-bold text-foreground">
              {activeTab === "leave"
                ? editLeaveId
                  ? "Edit Leave Type"
                  : "Create Leave Type"
                : activeTab === "currency"
                  ? editCurrencyId
                    ? "Edit Currency"
                    : "Create Currency"
                  : activeTab === "shift"
                    ? editShiftId
                      ? "Edit Shift Option"
                      : "Create Shift Option"
                    : activeTab === "location"
                      ? editLocationId
                        ? "Edit Location Option"
                        : "Create Location Option"
                      : editCategoryId
                        ? "Edit Category Option"
                        : "Create Category Option"}
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Configure system reference lookup parameters. Required fields are marked with an asterisk (*).
            </DialogDescription>
          </DialogHeader>

          {/* Leave Type Form */}
          {activeTab === "leave" && (
            <form onSubmit={handleLeaveSubmit} className="space-y-4 mt-2">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Code *</Label>
                  <Input
                    required
                    value={leaveForm.code}
                    onChange={(e) =>
                      setLeaveForm((p) => ({
                        ...p,
                        code: e.target.value.toUpperCase(),
                      }))
                    }
                    placeholder="AL, SL, ML"
                    className="h-9 font-mono uppercase text-xs"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Name *</Label>
                  <Input
                    required
                    value={leaveForm.name}
                    onChange={(e) =>
                      setLeaveForm((p) => ({ ...p, name: e.target.value }))
                    }
                    placeholder="Annual Leave, Sick Leave"
                    className="h-9 text-xs"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Jurisdiction Country *</Label>
                <select
                  value={leaveForm.countryId}
                  onChange={(e) =>
                    setLeaveForm((p) => ({ ...p, countryId: e.target.value }))
                  }
                  className="h-9 w-full rounded-xl border border-input bg-background px-3 text-xs font-medium text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                >
                  {countries.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.code} — {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Description</Label>
                <Textarea
                  value={leaveForm.description}
                  onChange={(e) =>
                    setLeaveForm((p) => ({ ...p, description: e.target.value }))
                  }
                  placeholder="Policy rules, entitlement conditions, annual accrual limits..."
                  rows={3}
                  className="text-xs resize-none"
                />
              </div>

              <div className="flex flex-wrap items-center gap-6 pt-2">
                <label className="flex items-center gap-2 text-xs cursor-pointer font-medium">
                  <Checkbox
                    checked={leaveForm.isPaid}
                    onCheckedChange={(c) =>
                      setLeaveForm((p) => ({ ...p, isPaid: c === true }))
                    }
                  />
                  <span>Paid Entitlement (Billable / Compensated)</span>
                </label>
                <label className="flex items-center gap-2 text-xs cursor-pointer font-medium">
                  <Checkbox
                    checked={leaveForm.isActive}
                    onCheckedChange={(c) =>
                      setLeaveForm((p) => ({ ...p, isActive: c === true }))
                    }
                  />
                  <span>Mark as Active</span>
                </label>
              </div>

              <DialogFooter className="mx-0 mb-0 mt-6 p-0 bg-transparent border-t border-border pt-4 w-full flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setIsModalOpen(false)}
                  disabled={isPending}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={isPending}>
                  {isPending ? "Saving…" : "Save Leave Type"}
                </Button>
              </DialogFooter>
            </form>
          )}

          {/* Currency Form */}
          {activeTab === "currency" && (
            <form onSubmit={handleCurrencySubmit} className="space-y-4 mt-2">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">ISO Code *</Label>
                  <Input
                    required
                    maxLength={3}
                    value={currencyForm.code}
                    onChange={(e) =>
                      setCurrencyForm((p) => ({
                        ...p,
                        code: e.target.value.toUpperCase(),
                      }))
                    }
                    placeholder="USD, INR, GBP"
                    className="h-9 font-mono uppercase text-xs"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Symbol *</Label>
                  <Input
                    required
                    maxLength={5}
                    value={currencyForm.symbol}
                    onChange={(e) =>
                      setCurrencyForm((p) => ({ ...p, symbol: e.target.value }))
                    }
                    placeholder="$, ₹, £, €"
                    className="h-9 text-xs font-mono font-bold"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Exchange Rate (vs USD) *</Label>
                  <Input
                    type="number"
                    step="0.0001"
                    min="0.0001"
                    required
                    value={currencyForm.exchangeRate}
                    onChange={(e) =>
                      setCurrencyForm((p) => ({
                        ...p,
                        exchangeRate: parseFloat(e.target.value) || 1.0,
                      }))
                    }
                    className="h-9 font-mono text-xs"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Currency Name *</Label>
                <Input
                  required
                  value={currencyForm.name}
                  onChange={(e) =>
                    setCurrencyForm((p) => ({ ...p, name: e.target.value }))
                  }
                  placeholder="US Dollar, Indian Rupee, British Pound"
                  className="h-9 text-xs"
                />
              </div>

              <div className="pt-2">
                <label className="flex items-center gap-2 text-xs cursor-pointer font-medium">
                  <Checkbox
                    checked={currencyForm.isActive}
                    onCheckedChange={(c) =>
                      setCurrencyForm((p) => ({ ...p, isActive: c === true }))
                    }
                  />
                  <span>Mark as Active Currency</span>
                </label>
              </div>

              <DialogFooter className="mx-0 mb-0 mt-6 p-0 bg-transparent border-t border-border pt-4 w-full flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setIsModalOpen(false)}
                  disabled={isPending}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={isPending}>
                  {isPending ? "Saving…" : "Save Currency"}
                </Button>
              </DialogFooter>
            </form>
          )}

          {/* Shift Form */}
          {activeTab === "shift" && (
            <form onSubmit={handleShiftSubmit} className="space-y-4 mt-2">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Shift Code *</Label>
                <Input
                  required
                  value={shiftForm.code}
                  onChange={(e) =>
                    setShiftForm((p) => ({
                      ...p,
                      code: e.target.value.toUpperCase(),
                    }))
                  }
                  placeholder="DAY, NIGHT, ROTATIONAL"
                  className="h-9 font-mono uppercase text-xs"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Shift Name *</Label>
                <Input
                  required
                  value={shiftForm.name}
                  onChange={(e) =>
                    setShiftForm((p) => ({ ...p, name: e.target.value }))
                  }
                  placeholder="Day Shift, Night Shift"
                  className="h-9 text-xs"
                />
              </div>

              <div className="pt-2">
                <label className="flex items-center gap-2 text-xs cursor-pointer font-medium">
                  <Checkbox
                    checked={shiftForm.isActive}
                    onCheckedChange={(c) =>
                      setShiftForm((p) => ({ ...p, isActive: c === true }))
                    }
                  />
                  <span>Mark as Active Shift</span>
                </label>
              </div>

              <DialogFooter className="mx-0 mb-0 mt-6 p-0 bg-transparent border-t border-border pt-4 w-full flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setIsModalOpen(false)}
                  disabled={isPending}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={isPending}>
                  {isPending ? "Saving…" : "Save Shift"}
                </Button>
              </DialogFooter>
            </form>
          )}

          {/* Location Form */}
          {activeTab === "location" && (
            <form onSubmit={handleLocationSubmit} className="space-y-4 mt-2">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Location Code *</Label>
                <Input
                  required
                  value={locationForm.code}
                  onChange={(e) =>
                    setLocationForm((p) => ({
                      ...p,
                      code: e.target.value.toUpperCase(),
                    }))
                  }
                  placeholder="OFFSHORE, ONSITE, REMOTE"
                  className="h-9 font-mono uppercase text-xs"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Location Name *</Label>
                <Input
                  required
                  value={locationForm.name}
                  onChange={(e) =>
                    setLocationForm((p) => ({ ...p, name: e.target.value }))
                  }
                  placeholder="Offshore Delivery Center, Client Onsite, Work From Home"
                  className="h-9 text-xs"
                />
              </div>

              <div className="pt-2">
                <label className="flex items-center gap-2 text-xs cursor-pointer font-medium">
                  <Checkbox
                    checked={locationForm.isActive}
                    onCheckedChange={(c) =>
                      setLocationForm((p) => ({ ...p, isActive: c === true }))
                    }
                  />
                  <span>Mark as Active Location</span>
                </label>
              </div>

              <DialogFooter className="mx-0 mb-0 mt-6 p-0 bg-transparent border-t border-border pt-4 w-full flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setIsModalOpen(false)}
                  disabled={isPending}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={isPending}>
                  {isPending ? "Saving…" : "Save Location"}
                </Button>
              </DialogFooter>
            </form>
          )}

          {/* Category Form */}
          {activeTab === "category" && (
            <form onSubmit={handleCategorySubmit} className="space-y-4 mt-2">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Category Code *</Label>
                <Input
                  required
                  value={categoryForm.code}
                  onChange={(e) =>
                    setCategoryForm((p) => ({
                      ...p,
                      code: e.target.value.toUpperCase(),
                    }))
                  }
                  placeholder="PROJECT_DELIVERY, BENCH, TRAINING"
                  className="h-9 font-mono uppercase text-xs"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Category Name *</Label>
                <Input
                  required
                  value={categoryForm.name}
                  onChange={(e) =>
                    setCategoryForm((p) => ({ ...p, name: e.target.value }))
                  }
                  placeholder="Project Delivery, Internal Bench, Upskilling"
                  className="h-9 text-xs"
                />
              </div>

              <div className="pt-2">
                <label className="flex items-center gap-2 text-xs cursor-pointer font-medium">
                  <Checkbox
                    checked={categoryForm.isActive}
                    onCheckedChange={(c) =>
                      setCategoryForm((p) => ({ ...p, isActive: c === true }))
                    }
                  />
                  <span>Mark as Active Category</span>
                </label>
              </div>

              <DialogFooter className="mx-0 mb-0 mt-6 p-0 bg-transparent border-t border-border pt-4 w-full flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setIsModalOpen(false)}
                  disabled={isPending}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={isPending}>
                  {isPending ? "Saving…" : "Save Category"}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* ─── Status Confirmation Dialog (Activation / Deactivation) ─── */}
      <Dialog
        open={Boolean(statusConfirmItem)}
        onOpenChange={(open) => !open && !isPending && setStatusConfirmItem(null)}
      >
        <DialogContent className="w-[calc(100%-2rem)] sm:max-w-md overflow-y-auto overflow-x-hidden p-6">
          <DialogHeader className="text-left space-y-2">
            <div className="flex items-center gap-2.5">
              <div
                className={`flex size-9 items-center justify-center rounded-xl ${
                  statusConfirmItem?.isActive
                    ? "bg-destructive/10 text-destructive"
                    : "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                }`}
              >
                <Power className="size-5" />
              </div>
              <DialogTitle className="text-base font-bold text-foreground">
                {statusConfirmItem?.isActive ? "Deactivate Option" : "Activate Option"}
              </DialogTitle>
            </div>
            <DialogDescription className="text-xs text-muted-foreground">
              Are you sure you want to {statusConfirmItem?.isActive ? "deactivate" : "activate"}{" "}
              <strong className="text-foreground">
                {statusConfirmItem?.name} ({statusConfirmItem?.code})
              </strong>
              ?
            </DialogDescription>
          </DialogHeader>

          <div className="my-2 text-xs text-muted-foreground space-y-2">
            <p>
              {statusConfirmItem?.isActive
                ? "Deactivating hides this option from new timesheet entries, projects, and dropdown selections. Historical records will remain completely intact."
                : "Activating makes this option immediately selectable across the platform."}
            </p>
          </div>

          <DialogFooter className="mx-0 mb-0 mt-4 p-0 bg-transparent border-t border-border pt-4 w-full flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              disabled={isPending}
              onClick={() => setStatusConfirmItem(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant={statusConfirmItem?.isActive ? "destructive" : "default"}
              disabled={isPending}
              onClick={confirmToggleStatus}
            >
              {isPending
                ? "Updating…"
                : statusConfirmItem?.isActive
                  ? "Yes, Deactivate"
                  : "Yes, Activate"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
