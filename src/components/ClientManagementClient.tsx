"use client";

import CustomFieldsEditor from "./CustomFieldsEditor";
import React, { useMemo, useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type {
  EnrichedClient,
  EnrichedClientCountry,
  ClientInput,
  ClientPortfolioMetrics,
} from "@/lib/clients/rules";
import type { BillingModelOption } from "@/lib/billing-models/rules";
import { selectableBillingModels } from "@/lib/billing-models/rules";
import { billingModelBadgeClass, billingModelOptionLabel } from "./billingModelStyles";
import {
  customFieldsFormSchema,
  readCustomFields,
  type CustomFieldsForm,
  type CustomFieldsFormInput,
} from "@/lib/clients/custom-fields";
import { upsertClient } from "@/actions/admin";
import { csvCell } from "@/lib/reports/analytics";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Plus,
  Edit2,
  X,
  Loader2,
  Search,
  Mail,
  Phone,
  User,
  Users,
  Check,
  Copy,
  Download,
  LayoutGrid,
  Table as TableIcon,
  Eye,
  Globe2,
  Coins,
  FolderKanban,
  Building2,
  ArrowUpDown,
  Calendar,
  Sparkles,
  ExternalLink,
  ShieldCheck,
  CheckCircle2,
  Briefcase,
  AlertTriangle,
} from "lucide-react";

/* ------------------------------------------------------------------ */
/*  Props & Constants                                                  */
/* ------------------------------------------------------------------ */

interface ClientManagementClientProps {
  initialClients: EnrichedClient[];
  countries: EnrichedClientCountry[];
  metrics?: ClientPortfolioMetrics;
  billingModels: BillingModelOption[];
}

const INPUT_CLASS =
  "h-9 w-full rounded-lg border border-input bg-background px-3 py-1.5 text-sm text-foreground placeholder:text-muted-foreground outline-none transition-colors focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 disabled:cursor-not-allowed disabled:opacity-50";

const FIELD_LABEL =
  "mb-1 block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground";

/* ------------------------------------------------------------------ */
/*  Main Component                                                     */
/* ------------------------------------------------------------------ */

export default function ClientManagementClient({
  initialClients,
  countries,
  metrics,
  billingModels,
}: ClientManagementClientProps) {
  const router = useRouter();
  const defaultBillingModelId = billingModels.find((model) => model.isActive)?.id ?? "";
  const [clients, setClients] = useState<EnrichedClient[]>(initialClients);

  // Sync state if initialClients updates
  React.useEffect(() => {
    setClients(initialClients);
  }, [initialClients]);

  // Filters & View State
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "INACTIVE">("ALL");
  const [billingModelFilter, setBillingModelFilter] = useState<string>("ALL");
  const [countryFilter, setCountryFilter] = useState<string>("ALL");
  const [sortBy, setSortBy] = useState<
    "name-asc" | "name-desc" | "code-asc" | "projects-desc" | "updated-desc"
  >("name-asc");
  const [viewMode, setViewMode] = useState<"grid" | "table">("grid");
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  // Transitions
  const [isPending, startTransition] = useTransition();

  // Dialog & Inspection State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [inspectClient, setInspectClient] = useState<EnrichedClient | null>(null);
  const [statusConfirmClient, setStatusConfirmClient] = useState<EnrichedClient | null>(null);
  const [statusError, setStatusError] = useState("");
  const [editClientId, setEditClientId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  // Form State
  const [formData, setFormData] = useState<ClientInput>({
    clientCode: "",
    name: "",
    legalName: "",
    countryId: countries[0]?.id || "",
    currency: countries[0]?.currency || "USD",
    billingModelId: defaultBillingModelId,
    isActive: true,
    contacts: [],
  });

  const customForm = useForm<CustomFieldsFormInput, unknown, CustomFieldsForm>({
    resolver: zodResolver(customFieldsFormSchema),
    defaultValues: { customFields: [] },
  });


  /* ------------------------------------------------------------------ */
  /*  Filter & Sort Logic                                               */
  /* ------------------------------------------------------------------ */

  const filteredClients = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();

    return clients
      .filter((client) => {
        // Search term matching
        if (q) {
          const matchCode = client.clientCode.toLowerCase().includes(q);
          const matchName = client.name.toLowerCase().includes(q);
          const matchLegal = client.legalName?.toLowerCase().includes(q) ?? false;
          const matchCountry = client.country?.name.toLowerCase().includes(q) ?? false;
          const matchCurrency = client.currency.toLowerCase().includes(q);
          const matchContacts = client.contacts.some(
            (c) =>
              c.name.toLowerCase().includes(q) ||
              c.email.toLowerCase().includes(q) ||
              (c.designation?.toLowerCase().includes(q) ?? false)
          );

          if (
            !matchCode &&
            !matchName &&
            !matchLegal &&
            !matchCountry &&
            !matchCurrency &&
            !matchContacts
          ) {
            return false;
          }
        }

        // Status filter
        if (statusFilter === "ACTIVE" && !client.isActive) return false;
        if (statusFilter === "INACTIVE" && client.isActive) return false;

        // Billing model filter
        if (billingModelFilter !== "ALL" && client.billingModelId !== billingModelFilter) {
          return false;
        }

        // Country filter
        if (countryFilter !== "ALL" && client.countryId !== countryFilter) {
          return false;
        }

        return true;
      })
      .sort((a, b) => {
        switch (sortBy) {
          case "name-asc":
            return a.name.localeCompare(b.name);
          case "name-desc":
            return b.name.localeCompare(a.name);
          case "code-asc":
            return a.clientCode.localeCompare(b.clientCode);
          case "projects-desc":
            return (b._count?.projects ?? 0) - (a._count?.projects ?? 0);
          case "updated-desc":
            return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
          default:
            return 0;
        }
      });
  }, [clients, searchTerm, statusFilter, billingModelFilter, countryFilter, sortBy]);

  /* ------------------------------------------------------------------ */
  /*  Modal Openers                                                     */
  /* ------------------------------------------------------------------ */

  const openAddModal = () => {
    setEditClientId(null);
    customForm.reset({ customFields: [] });
    setFormData({
      clientCode: "",
      name: "",
      legalName: "",
      countryId: countries[0]?.id || "",
      currency: countries[0]?.currency || "USD",
      billingModelId: defaultBillingModelId,
      isActive: true,
      contacts: [
        {
          name: "",
          designation: "",
          email: "",
          phone: "",
          isPrimary: true,
          isActive: true,
        },
      ],
    });
    setErrorMsg("");
    setSuccessMsg("");
    setIsModalOpen(true);
  };

  const openEditModal = (client: EnrichedClient) => {
    setEditClientId(client.id);
    customForm.reset({ customFields: readCustomFields(client.customFields) });
    setFormData({
      clientCode: client.clientCode,
      name: client.name,
      legalName: client.legalName || "",
      countryId: client.countryId,
      currency: client.currency,
      billingModelId: client.billingModelId,
      isActive: client.isActive,
      contacts:
        client.contacts?.map((c) => ({
          id: c.id,
          name: c.name,
          designation: c.designation || "",
          email: c.email,
          phone: c.phone || "",
          isPrimary: c.isPrimary,
          isActive: c.isActive,
        })) || [],
    });
    setErrorMsg("");
    setSuccessMsg("");
    setIsModalOpen(true);
  };

  const handleCountryChange = (countryId: string) => {
    const selectedCountry = countries.find((c) => c.id === countryId);
    setFormData((prev) => ({
      ...prev,
      countryId,
      currency: selectedCountry?.currency || prev.currency,
    }));
  };

  const handleAddContact = () => {
    setFormData((prev) => ({
      ...prev,
      contacts: [
        ...prev.contacts,
        {
          name: "",
          designation: "",
          email: "",
          phone: "",
          isPrimary: prev.contacts.length === 0,
          isActive: true,
        },
      ],
    }));
  };

  const handleRemoveContact = (index: number) => {
    setFormData((prev) => {
      const updated = prev.contacts.filter((_, idx) => idx !== index);
      if (updated.length > 0 && !updated.some((c) => c.isPrimary)) {
        updated[0].isPrimary = true;
      }
      return { ...prev, contacts: updated };
    });
  };

  const handleContactChange = <K extends keyof ClientInput["contacts"][number]>(
    index: number,
    field: K,
    value: ClientInput["contacts"][number][K]
  ) => {
    setFormData((prev) => {
      const updated = prev.contacts.map((c, idx) => {
        if (idx === index) {
          return { ...c, [field]: value };
        }
        if (field === "isPrimary" && value === true && idx !== index) {
          return { ...c, isPrimary: false };
        }
        return c;
      });
      return { ...prev, contacts: updated };
    });
  };

  /* ------------------------------------------------------------------ */
  /*  Form Submission                                                   */
  /* ------------------------------------------------------------------ */

  const handleSubmit = (customValues: CustomFieldsForm) => {
    setErrorMsg("");
    setSuccessMsg("");

    const code = formData.clientCode.trim().toUpperCase();
    const name = formData.name.trim();

    if (!code || code.length < 2) {
      setErrorMsg("Client code must be at least 2 characters.");
      return;
    }
    if (!name || name.length < 2) {
      setErrorMsg("Client name must be at least 2 characters.");
      return;
    }

    for (let i = 0; i < formData.contacts.length; i++) {
      const c = formData.contacts[i];
      if (!c.name.trim() || !c.email.trim()) {
        setErrorMsg(`Contact #${i + 1} requires a valid name and email address.`);
        return;
      }
    }

    startTransition(async () => {
      const res = await upsertClient({
        id: editClientId || undefined,
        clientCode: code,
        name,
        legalName: formData.legalName?.trim() || null,
        countryId: formData.countryId,
        currency: formData.currency.trim().toUpperCase(),
        billingModelId: formData.billingModelId,
        isActive: formData.isActive,
        contacts: formData.contacts.map((c) => ({
          id: c.id,
          name: c.name.trim(),
          designation: c.designation?.trim() || null,
          email: c.email.trim(),
          phone: c.phone?.trim() || null,
          isPrimary: c.isPrimary,
          isActive: c.isActive,
        })),
        customFields: customValues.customFields,
      });

      if (res.success && res.client) {
        setSuccessMsg(
          editClientId
            ? `Client "${name}" profile successfully updated.`
            : `Client "${name}" profile successfully registered.`
        );
        setTimeout(() => {
          setIsModalOpen(false);
          router.refresh();
        }, 750);
      } else {
        setErrorMsg(res.error || "Failed to save client profile.");
      }
    });
  };

  /* ------------------------------------------------------------------ */
  /*  Toggle Active Status with Confirmation Dialog                     */
  /* ------------------------------------------------------------------ */

  const openStatusConfirm = (client: EnrichedClient) => {
    setStatusError("");
    setStatusConfirmClient(client);
  };

  const confirmToggleClientStatus = (client: EnrichedClient) => {
    setStatusError("");
    startTransition(async () => {
      try {
        const res = await upsertClient({
          id: client.id,
          clientCode: client.clientCode,
          name: client.name,
          legalName: client.legalName,
          countryId: client.countryId,
          currency: client.currency,
          billingModelId: client.billingModelId,
          isActive: !client.isActive,
          contacts: client.contacts.map((c) => ({
            id: c.id,
            name: c.name,
            designation: c.designation,
            email: c.email,
            phone: c.phone,
            isPrimary: c.isPrimary,
            isActive: c.isActive,
          })),
          customFields: readCustomFields(client.customFields),
        });

        if (res.success && res.client) {
          setClients((prev) =>
            prev.map((c) => (c.id === client.id ? { ...c, isActive: !c.isActive } : c))
          );
          setStatusConfirmClient(null);
          router.refresh();
        } else {
          setStatusError(res.error || "Failed to update client status.");
        }
      } catch (err) {
        setStatusError(
          err instanceof Error ? err.message : "An unexpected error occurred."
        );
      }
    });
  };

  /* ------------------------------------------------------------------ */
  /*  CSV Export                                                        */
  /* ------------------------------------------------------------------ */

  const exportClientsCsv = () => {
    const headers = [
      "Client Code",
      "Client Name",
      "Legal Name",
      "Country",
      "Currency",
      "Billing Model",
      "Status",
      "Active Projects Count",
      "Primary Contact Name",
      "Primary Contact Email",
      "Primary Contact Phone",
      "Created At",
    ];

    const rows = filteredClients.map((c) => {
      const primaryContact = c.contacts.find((ct) => ct.isPrimary);
      return [
        c.clientCode,
        c.name,
        c.legalName || "",
        c.country?.name || "",
        c.currency,
        c.billingModel.name,
        c.isActive ? "ACTIVE" : "INACTIVE",
        c.projects?.length || 0,
        primaryContact?.name || "",
        primaryContact?.email || "",
        primaryContact?.phone || "",
        new Date(c.createdAt).toLocaleDateString(),
      ];
    });

    const csvContent =
      "\uFEFF" +
      [headers, ...rows]
        .map((row) => row.map(csvCell).join(","))
        .join("\r\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `workpilot_clients_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  /* ------------------------------------------------------------------ */
  /*  Copy Code Helper                                                  */
  /* ------------------------------------------------------------------ */

  const copyClientCode = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 1800);
  };

  /* ------------------------------------------------------------------ */
  /*  Active Counts                                                     */
  /* ------------------------------------------------------------------ */

  const activeCount = useMemo(() => clients.filter((c) => c.isActive).length, [clients]);
  const inactiveCount = clients.length - activeCount;

  return (
    <div className="space-y-6">
      {/* ─── Filter & Workspace Controls Bar ─── */}
      <div className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-4 shadow-xs">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          {/* Search bar & quick filters */}
          <div className="flex flex-1 flex-wrap items-center gap-2.5">
            {/* Search Input */}
            <div className="relative min-w-[240px] flex-1 max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <input
                type="text"
                placeholder="Search code, client name, legal entity, contact..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                aria-label="Search clients"
                className="h-9 w-full rounded-lg border border-input bg-background pl-9 pr-8 text-sm text-foreground placeholder:text-muted-foreground outline-none transition-colors focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm("")}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:text-foreground"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>

            {/* Status Filter Segmented Control */}
            <div className="flex items-center rounded-lg border border-border bg-muted/40 p-0.5 text-xs font-medium">
              <button
                type="button"
                onClick={() => setStatusFilter("ALL")}
                className={`rounded-md px-2.5 py-1 transition ${
                  statusFilter === "ALL"
                    ? "bg-card font-semibold text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                All ({clients.length})
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter("ACTIVE")}
                className={`rounded-md px-2.5 py-1 transition ${
                  statusFilter === "ACTIVE"
                    ? "bg-card font-semibold text-emerald-600 shadow-xs dark:text-emerald-400"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Active ({activeCount})
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter("INACTIVE")}
                className={`rounded-md px-2.5 py-1 transition ${
                  statusFilter === "INACTIVE"
                    ? "bg-card font-semibold text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Inactive ({inactiveCount})
              </button>
            </div>

            {/* Billing Model Dropdown Filter */}
            <select
              value={billingModelFilter}
              onChange={(e) => setBillingModelFilter(e.target.value)}
              aria-label="Filter by billing model"
              className="h-9 rounded-lg border border-input bg-background px-3 text-xs font-medium text-foreground outline-none transition hover:border-ring focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40"
            >
              <option value="ALL">All Billing Models</option>
              {billingModels.map((model) => (
                <option key={model.id} value={model.id}>
                  {billingModelOptionLabel(model)}
                </option>
              ))}
            </select>

            {/* Country Dropdown Filter */}
            <select
              value={countryFilter}
              onChange={(e) => setCountryFilter(e.target.value)}
              aria-label="Filter by country"
              className="h-9 rounded-lg border border-input bg-background px-3 text-xs font-medium text-foreground outline-none transition hover:border-ring focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40"
            >
              <option value="ALL">All Operating Countries</option>
              {countries.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.currency})
                </option>
              ))}
            </select>
          </div>

          {/* Action Tools & Primary CTA */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Sort Selector */}
            <div className="flex items-center gap-1.5 rounded-lg border border-border bg-muted/20 px-2 py-1 text-xs">
              <ArrowUpDown className="size-3 text-muted-foreground" />
              <select
                value={sortBy}
                onChange={(e) =>
                  setSortBy(
                    e.target.value as
                      | "name-asc"
                      | "name-desc"
                      | "code-asc"
                      | "projects-desc"
                      | "updated-desc"
                  )
                }
                aria-label="Sort clients"
                className="bg-transparent text-xs font-medium text-foreground outline-none"
              >
                <option value="name-asc">Name (A → Z)</option>
                <option value="name-desc">Name (Z → A)</option>
                <option value="code-asc">Code (A → Z)</option>
                <option value="projects-desc">Most Projects</option>
                <option value="updated-desc">Recently Updated</option>
              </select>
            </div>

            {/* View Mode Toggle */}
            <div className="flex items-center rounded-lg border border-border bg-muted/40 p-0.5">
              <button
                type="button"
                onClick={() => setViewMode("grid")}
                aria-label="Grid view"
                className={`rounded-md p-1.5 transition ${
                  viewMode === "grid"
                    ? "bg-card text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <LayoutGrid className="size-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode("table")}
                aria-label="Table view"
                className={`rounded-md p-1.5 transition ${
                  viewMode === "table"
                    ? "bg-card text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <TableIcon className="size-4" />
              </button>
            </div>

            {/* Export CSV Button */}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={exportClientsCsv}
              disabled={filteredClients.length === 0}
              className="h-9 gap-1.5 text-xs font-medium active:scale-[0.98] transition"
            >
              <Download className="size-3.5" />
              <span>Export CSV</span>
            </Button>

            {/* Register Client CTA */}
            <Button
              type="button"
              size="sm"
              onClick={openAddModal}
              className="h-9 gap-1.5 bg-primary px-3.5 text-xs font-semibold text-primary-foreground shadow-xs transition hover:bg-primary/90 active:scale-[0.98]"
            >
              <Plus className="size-4" />
              <span>Register Client</span>
            </Button>
          </div>
        </div>

        {/* Filter Summary & Active Criteria Tags */}
        {(searchTerm ||
          statusFilter !== "ALL" ||
          billingModelFilter !== "ALL" ||
          countryFilter !== "ALL") && (
          <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3 text-xs">
            <span className="text-muted-foreground">Active filters:</span>
            {searchTerm && (
              <span className="inline-flex items-center gap-1 rounded-md border border-border bg-muted/40 px-2 py-0.5 font-medium text-foreground">
                Search: &ldquo;{searchTerm}&rdquo;
                <button
                  type="button"
                  onClick={() => setSearchTerm("")}
                  className="text-muted-foreground hover:text-foreground"
                >
                  <X className="size-3" />
                </button>
              </span>
            )}
            {statusFilter !== "ALL" && (
              <span className="inline-flex items-center gap-1 rounded-md border border-border bg-muted/40 px-2 py-0.5 font-medium text-foreground">
                Status: {statusFilter}
                <button
                  type="button"
                  onClick={() => setStatusFilter("ALL")}
                  className="text-muted-foreground hover:text-foreground"
                >
                  <X className="size-3" />
                </button>
              </span>
            )}
            {billingModelFilter !== "ALL" && (
              <span className="inline-flex items-center gap-1 rounded-md border border-border bg-muted/40 px-2 py-0.5 font-medium text-foreground">
                Model: {billingModels.find((model) => model.id === billingModelFilter)?.name}
                <button
                  type="button"
                  onClick={() => setBillingModelFilter("ALL")}
                  className="text-muted-foreground hover:text-foreground"
                >
                  <X className="size-3" />
                </button>
              </span>
            )}
            {countryFilter !== "ALL" && (
              <span className="inline-flex items-center gap-1 rounded-md border border-border bg-muted/40 px-2 py-0.5 font-medium text-foreground">
                Country: {countries.find((c) => c.id === countryFilter)?.name}
                <button
                  type="button"
                  onClick={() => setCountryFilter("ALL")}
                  className="text-muted-foreground hover:text-foreground"
                >
                  <X className="size-3" />
                </button>
              </span>
            )}
            <button
              type="button"
              onClick={() => {
                setSearchTerm("");
                setStatusFilter("ALL");
                setBillingModelFilter("ALL");
                setCountryFilter("ALL");
              }}
              className="text-xs font-semibold text-primary underline-offset-4 hover:underline"
            >
              Reset all filters
            </button>
            <span className="ml-auto text-xs text-muted-foreground tabular-nums">
              Showing {filteredClients.length} of {clients.length} clients
            </span>
          </div>
        )}
      </div>

      {/* ─── Client Presentation Area ─── */}
      {filteredClients.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card/60 p-12 text-center">
          <div className="mx-auto flex size-12 items-center justify-center rounded-xl bg-muted text-muted-foreground">
            <Building2 className="size-6" />
          </div>
          <h3 className="mt-3 text-base font-semibold text-foreground">
            {clients.length === 0 ? "No clients registered" : "No matching clients found"}
          </h3>
          <p className="mt-1 text-sm text-muted-foreground max-w-sm mx-auto">
            {clients.length === 0
              ? "Get started by registering your first enterprise client profile with service agreements and liaison contacts."
              : "No clients matched your active filter or search criteria. Try adjusting keywords or resetting filters."}
          </p>
          <div className="mt-5 flex justify-center gap-3">
            {clients.length === 0 ? (
              <Button
                type="button"
                onClick={openAddModal}
                className="gap-1.5 bg-primary text-xs font-semibold"
              >
                <Plus className="size-4" /> Register First Client
              </Button>
            ) : (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setSearchTerm("");
                  setStatusFilter("ALL");
                  setBillingModelFilter("ALL");
                  setCountryFilter("ALL");
                }}
                className="text-xs"
              >
                Clear all filters
              </Button>
            )}
          </div>
        </div>
      ) : viewMode === "grid" ? (
        /* ─── Grid / Bento Dossier View ─── */
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {filteredClients.map((client) => {
            const primaryContact = client.contacts?.find((c) => c.isPrimary);
            const secondaryContactsCount = client.contacts
              ? client.contacts.filter((c) => !c.isPrimary).length
              : 0;
            const customFieldsList = readCustomFields(client.customFields);

            return (
              <div
                key={client.id}
                className="group relative flex flex-col justify-between rounded-2xl border border-border bg-card p-6 shadow-xs transition duration-200 hover:border-primary/40 hover:shadow-md"
              >
                <div>
                  {/* Top Bar: Code, Status & Actions */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      {/* Client Code Pill with Copy Action */}
                      <button
                        type="button"
                        onClick={() => copyClientCode(client.clientCode)}
                        title="Click to copy client code"
                        className="inline-flex items-center gap-1.5 rounded-md border border-primary/20 bg-primary/5 px-2.5 py-1 font-mono text-xs font-bold text-primary transition hover:bg-primary/10"
                      >
                        <span>{client.clientCode}</span>
                        {copiedCode === client.clientCode ? (
                          <Check className="size-3 text-emerald-600 dark:text-emerald-400" />
                        ) : (
                          <Copy className="size-3 text-primary/60 opacity-0 group-hover:opacity-100 transition" />
                        )}
                      </button>

                      {/* Active Status Badge */}
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          client.isActive
                            ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 ring-1 ring-inset ring-emerald-500/20"
                            : "bg-muted text-muted-foreground ring-1 ring-inset ring-border"
                        }`}
                      >
                        <span
                          className={`size-1.5 rounded-full ${
                            client.isActive ? "bg-emerald-500" : "bg-muted-foreground"
                          }`}
                        />
                        {client.isActive ? "Active" : "Inactive"}
                      </span>
                    </div>

                    {/* Quick Card Actions */}
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setInspectClient(client)}
                        title="View Full Client Dossier"
                        className="rounded-lg border border-border bg-muted/40 p-1.5 text-muted-foreground transition hover:bg-muted hover:text-foreground"
                      >
                        <Eye className="size-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditModal(client)}
                        title="Edit Client Profile"
                        className="rounded-lg border border-border bg-muted/40 p-1.5 text-muted-foreground transition hover:bg-muted hover:text-foreground"
                      >
                        <Edit2 className="size-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Client Name & Legal Name */}
                  <div className="mt-3.5">
                    <h3 className="font-display text-lg font-bold tracking-tight text-foreground group-hover:text-primary transition-colors">
                      {client.name}
                    </h3>
                    {client.legalName && client.legalName !== client.name && (
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        <span className="font-medium text-foreground/70">Legal:</span>{" "}
                        {client.legalName}
                      </p>
                    )}
                  </div>

                  {/* Financial & Regional Attributes Strip */}
                  <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-muted/30 px-2.5 py-1 text-foreground">
                      <Globe2 className="size-3.5 text-muted-foreground" />
                      <span>{client.country?.name || "Global"}</span>
                    </span>

                    <span className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-muted/30 px-2.5 py-1 font-mono font-semibold text-foreground">
                      <Coins className="size-3.5 text-muted-foreground" />
                      <span>{client.currency}</span>
                    </span>

                    <span
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-medium ${
                        billingModelBadgeClass(client.billingModel.behavior)
                      }`}
                    >
                      <span>{client.billingModel.name}</span>
                    </span>
                  </div>

                  {/* Primary Liaison Contact Card */}
                  <div className="mt-4 rounded-xl border border-border bg-muted/30 p-3.5">
                    <div className="flex items-center justify-between text-[11px] font-semibold text-muted-foreground">
                      <span className="flex items-center gap-1.5 uppercase tracking-wider">
                        <User className="size-3 text-primary" />
                        Primary Liaison Contact
                      </span>
                      {secondaryContactsCount > 0 && (
                        <span className="text-[10px] text-muted-foreground">
                          +{secondaryContactsCount} additional
                        </span>
                      )}
                    </div>

                    {primaryContact ? (
                      <div className="mt-2 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-bold text-foreground">
                            {primaryContact.name}
                          </span>
                          {primaryContact.designation && (
                            <span className="text-[11px] text-muted-foreground">
                              · {primaryContact.designation}
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-muted-foreground">
                          <a
                            href={`mailto:${primaryContact.email}`}
                            className="inline-flex items-center gap-1 hover:text-primary transition"
                          >
                            <Mail className="size-3" />
                            <span>{primaryContact.email}</span>
                          </a>
                          {primaryContact.phone && (
                            <a
                              href={`tel:${primaryContact.phone}`}
                              className="inline-flex items-center gap-1 hover:text-primary transition"
                            >
                              <Phone className="size-3" />
                              <span>{primaryContact.phone}</span>
                            </a>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="mt-1.5 text-xs italic text-amber-600 dark:text-amber-400">
                        No primary liaison designated.
                      </div>
                    )}
                  </div>

                  {/* Custom Metadata Chips */}
                  {customFieldsList.length > 0 && (
                    <div className="mt-3.5 flex flex-wrap items-center gap-1.5">
                      {customFieldsList.slice(0, 3).map((field) => (
                        <span
                          key={field.name}
                          className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-2 py-0.5 text-[10px] text-muted-foreground"
                          title={`${field.name}: ${field.value}`}
                        >
                          <span className="font-medium text-foreground">{field.name}:</span>
                          <span className="truncate max-w-[120px]">{field.value || "—"}</span>
                        </span>
                      ))}
                      {customFieldsList.length > 3 && (
                        <span className="text-[10px] font-medium text-muted-foreground">
                          +{customFieldsList.length - 3} more
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {/* Card Footer: Project Count & Action Trigger */}
                <div className="mt-5 flex items-center justify-between border-t border-border pt-4 text-xs">
                  <span className="flex items-center gap-1.5 text-muted-foreground">
                    <FolderKanban className="size-3.5 text-primary" />
                    <strong className="font-semibold text-foreground tabular-nums">
                      {client.projects?.length || 0}
                    </strong>{" "}
                    Active {client.projects?.length === 1 ? "Project" : "Projects"}
                  </span>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openStatusConfirm(client)}
                      disabled={isPending}
                      className="cursor-pointer text-[11px] font-medium text-muted-foreground transition hover:text-foreground"
                    >
                      {client.isActive ? "Deactivate" : "Activate"}
                    </button>
                    <span className="text-border">·</span>
                    <button
                      type="button"
                      onClick={() => setInspectClient(client)}
                      className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-primary transition hover:underline"
                    >
                      <span>View Dossier</span>
                      <ExternalLink className="size-3" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* ─── High-Density Ledger Table View ─── */
        <div className="rounded-2xl border border-border bg-card shadow-xs overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/40 hover:bg-muted/40">
                <TableHead className="w-32 font-semibold">Client Code</TableHead>
                <TableHead className="font-semibold">Company &amp; Legal Entity</TableHead>
                <TableHead className="w-40 font-semibold">Jurisdiction &amp; Currency</TableHead>
                <TableHead className="w-36 font-semibold">Billing Model</TableHead>
                <TableHead className="w-28 text-center font-semibold">Projects</TableHead>
                <TableHead className="font-semibold">Primary Liaison</TableHead>
                <TableHead className="w-24 text-center font-semibold">Status</TableHead>
                <TableHead className="w-28 text-right font-semibold">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredClients.map((client) => {
                const primaryContact = client.contacts?.find((c) => c.isPrimary);

                return (
                  <TableRow
                    key={client.id}
                    className="hover:bg-muted/30 transition-colors cursor-pointer"
                    onClick={() => setInspectClient(client)}
                  >
                    {/* Client Code */}
                    <TableCell className="font-mono text-xs font-bold text-primary">
                      <div className="flex items-center gap-1.5">
                        <span>{client.clientCode}</span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            copyClientCode(client.clientCode);
                          }}
                          className="text-muted-foreground hover:text-foreground p-0.5 rounded"
                          title="Copy client code"
                        >
                          {copiedCode === client.clientCode ? (
                            <Check className="size-3 text-emerald-600" />
                          ) : (
                            <Copy className="size-3 opacity-60 hover:opacity-100" />
                          )}
                        </button>
                      </div>
                    </TableCell>

                    {/* Company Name */}
                    <TableCell>
                      <div className="font-semibold text-foreground">{client.name}</div>
                      {client.legalName && client.legalName !== client.name && (
                        <div className="text-[11px] text-muted-foreground truncate max-w-xs">
                          {client.legalName}
                        </div>
                      )}
                    </TableCell>

                    {/* Jurisdiction & Currency */}
                    <TableCell>
                      <div className="flex items-center gap-1.5 text-xs text-foreground">
                        <Globe2 className="size-3 text-muted-foreground" />
                        <span>{client.country?.name}</span>
                        <span className="font-mono text-[11px] font-semibold text-muted-foreground">
                          ({client.currency})
                        </span>
                      </div>
                    </TableCell>

                    {/* Billing Model */}
                    <TableCell>
                      <span
                        className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-medium ${
                          billingModelBadgeClass(client.billingModel.behavior)
                        }`}
                      >
                        {client.billingModel.name}
                      </span>
                    </TableCell>

                    {/* Active Projects Count */}
                    <TableCell className="text-center font-mono font-semibold tabular-nums text-foreground">
                      {client.projects?.length || 0}
                    </TableCell>

                    {/* Primary Liaison */}
                    <TableCell>
                      {primaryContact ? (
                        <div className="text-xs">
                          <div className="font-medium text-foreground">
                            {primaryContact.name}
                          </div>
                          <div className="text-[11px] text-muted-foreground">
                            {primaryContact.email}
                          </div>
                        </div>
                      ) : (
                        <span className="text-xs italic text-amber-600">None assigned</span>
                      )}
                    </TableCell>

                    {/* Status */}
                    <TableCell className="text-center">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          client.isActive
                            ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 ring-1 ring-inset ring-emerald-500/20"
                            : "bg-muted text-muted-foreground ring-1 ring-inset ring-border"
                        }`}
                      >
                        <span
                          className={`size-1 rounded-full ${
                            client.isActive ? "bg-emerald-500" : "bg-muted-foreground"
                          }`}
                        />
                        {client.isActive ? "Active" : "Inactive"}
                      </span>
                    </TableCell>

                    {/* Actions */}
                    <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-xs"
                          onClick={() => setInspectClient(client)}
                          title="View Client Dossier"
                        >
                          <Eye className="size-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-xs"
                          onClick={() => openEditModal(client)}
                          title="Edit Client Profile"
                        >
                          <Edit2 className="size-3.5" />
                        </Button>
                        <button
                          type="button"
                          onClick={() => openStatusConfirm(client)}
                          disabled={isPending}
                          title={client.isActive ? "Deactivate Client Account" : "Activate Client Account"}
                          className={`rounded px-1.5 py-0.5 text-[10px] font-semibold transition ${
                            client.isActive
                              ? "text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                              : "text-emerald-600 hover:bg-emerald-500/10 hover:text-emerald-700 dark:text-emerald-400"
                          }`}
                        >
                          {client.isActive ? "Deactivate" : "Activate"}
                        </button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}

      {/* ─── Client Dossier Quick View Modal ─── */}
      <Dialog
        open={!!inspectClient}
        onOpenChange={(open) => !open && setInspectClient(null)}
      >
        <DialogContent className="w-[calc(100%-2rem)] sm:max-w-3xl md:max-w-4xl max-h-[88dvh] overflow-y-auto overflow-x-hidden p-6 sm:p-7">
          {inspectClient && (
            <div className="space-y-6 w-full min-w-0 max-w-full">
              <DialogHeader className="space-y-2 text-left">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-md border border-primary/20 bg-primary/5 px-2.5 py-0.5 font-mono text-xs font-bold text-primary">
                    {inspectClient.clientCode}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      inspectClient.isActive
                        ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 ring-1 ring-emerald-500/20"
                        : "bg-muted text-muted-foreground ring-1 ring-border"
                    }`}
                  >
                    <span
                      className={`size-1.5 rounded-full ${
                        inspectClient.isActive ? "bg-emerald-500" : "bg-muted-foreground"
                      }`}
                    />
                    {inspectClient.isActive ? "Active Account" : "Inactive Account"}
                  </span>
                </div>
                <DialogTitle className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
                  {inspectClient.name}
                </DialogTitle>
                {inspectClient.legalName && (
                  <DialogDescription className="text-xs text-muted-foreground">
                    Legal Registration: {inspectClient.legalName}
                  </DialogDescription>
                )}
              </DialogHeader>

              {/* Master Commercial Meta */}
              <div className="grid grid-cols-2 gap-3.5 rounded-xl border border-border bg-muted/30 p-4 text-xs sm:grid-cols-4 w-full min-w-0">
                <div className="min-w-0">
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    Operating Country
                  </span>
                  <span className="mt-1 block font-semibold text-foreground truncate" title={inspectClient.country?.name}>
                    {inspectClient.country?.name || "Global"}
                  </span>
                </div>
                <div className="min-w-0">
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    Currency ISO
                  </span>
                  <span className="mt-1 block font-mono font-semibold text-foreground">
                    {inspectClient.currency}
                  </span>
                </div>
                <div className="min-w-0">
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    Billing Model
                  </span>
                  <span className="mt-1 block font-semibold text-foreground truncate">
                    {inspectClient.billingModel.name}
                  </span>
                </div>
                <div className="min-w-0">
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    Registered Projects
                  </span>
                  <span className="mt-1 block font-display font-bold tabular-nums text-foreground">
                    {inspectClient.projects?.length || 0} Active
                  </span>
                </div>
              </div>

              {/* Contacts Directory */}
              <div className="w-full min-w-0">
                <h4 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-foreground">
                  <Users className="size-3.5 text-primary" />
                  <span>Client Liaison Contacts ({inspectClient.contacts?.length || 0})</span>
                </h4>
                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 w-full min-w-0">
                  {inspectClient.contacts && inspectClient.contacts.length > 0 ? (
                    inspectClient.contacts.map((contact) => (
                      <div
                        key={contact.id}
                        className="flex flex-col justify-between gap-2.5 rounded-xl border border-border bg-card p-3.5 min-w-0 overflow-hidden"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-bold text-foreground truncate max-w-[180px]">
                              {contact.name}
                            </span>
                            {contact.isPrimary && (
                              <Badge variant="secondary" className="text-[10px] shrink-0">
                                Primary Liaison
                              </Badge>
                            )}
                            {!contact.isActive && (
                              <span className="text-[10px] text-muted-foreground shrink-0">
                                (Inactive)
                              </span>
                            )}
                          </div>
                          {contact.designation && (
                            <p className="mt-0.5 text-[11px] text-muted-foreground truncate">
                              {contact.designation}
                            </p>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-muted-foreground min-w-0">
                          <a
                            href={`mailto:${contact.email}`}
                            className="inline-flex items-center gap-1 hover:text-primary transition truncate max-w-full"
                            title={contact.email}
                          >
                            <Mail className="size-3 shrink-0" />
                            <span className="truncate">{contact.email}</span>
                          </a>
                          {contact.phone && (
                            <a
                              href={`tel:${contact.phone}`}
                              className="inline-flex items-center gap-1 hover:text-primary transition shrink-0"
                            >
                              <Phone className="size-3 shrink-0" />
                              <span>{contact.phone}</span>
                            </a>
                          )}
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="col-span-full rounded-lg border border-dashed border-border p-4 text-center text-xs italic text-muted-foreground">
                      No liaison contacts registered.
                    </div>
                  )}
                </div>
              </div>

              {/* Linked Projects */}
              <div className="w-full min-w-0">
                <h4 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-foreground">
                  <FolderKanban className="size-3.5 text-primary" />
                  <span>Linked Delivery Projects ({inspectClient.projects?.length || 0})</span>
                </h4>
                <div className="mt-3 w-full min-w-0">
                  {inspectClient.projects && inspectClient.projects.length > 0 ? (
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 md:grid-cols-3 w-full min-w-0">
                      {inspectClient.projects.map((proj) => (
                        <div
                          key={proj.id}
                          className="flex items-center justify-between gap-2 rounded-xl border border-border bg-card p-3 text-xs min-w-0 overflow-hidden"
                        >
                          <div className="min-w-0 flex-1">
                            <span className="font-mono text-[10px] font-bold text-primary">
                              {proj.projectCode}
                            </span>
                            <div className="font-semibold text-foreground truncate" title={proj.name}>
                              {proj.name}
                            </div>
                          </div>
                          <Badge variant="outline" className="text-[10px] shrink-0">
                            {proj.status}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="rounded-lg border border-dashed border-border p-4 text-center text-xs italic text-muted-foreground">
                      No active projects currently linked to this client.
                    </div>
                  )}
                </div>
              </div>

              {/* Custom Attributes */}
              {readCustomFields(inspectClient.customFields).length > 0 && (
                <div className="w-full min-w-0">
                  <h4 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-foreground">
                    <Sparkles className="size-3.5 text-primary" />
                    <span>Custom Finance Attributes</span>
                  </h4>
                  <dl className="mt-3 grid grid-cols-1 gap-3 rounded-xl border border-border bg-muted/20 p-4 text-xs sm:grid-cols-2 md:grid-cols-3 w-full min-w-0">
                    {readCustomFields(inspectClient.customFields).map((field) => (
                      <div key={field.name} className="min-w-0">
                        <dt className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground truncate" title={field.name}>
                          {field.name}
                        </dt>
                        <dd className="mt-0.5 font-medium text-foreground break-words">
                          {field.value || "—"}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </div>
              )}

              <DialogFooter className="mx-0 mb-0 mt-6 flex flex-row items-center justify-between sm:justify-between border-t border-border pt-4 bg-transparent p-0 w-full">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setInspectClient(null)}
                >
                  Close
                </Button>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant={inspectClient.isActive ? "outline" : "default"}
                    onClick={() => {
                      const c = inspectClient;
                      setInspectClient(null);
                      openStatusConfirm(c);
                    }}
                    className={
                      inspectClient.isActive
                        ? "text-destructive hover:bg-destructive/10 border-destructive/20"
                        : "bg-emerald-600 hover:bg-emerald-700 text-white"
                    }
                  >
                    {inspectClient.isActive ? "Deactivate Account" : "Activate Account"}
                  </Button>
                  <Button
                    type="button"
                    onClick={() => {
                      const c = inspectClient;
                      setInspectClient(null);
                      openEditModal(c);
                    }}
                    className="gap-1.5 bg-primary"
                  >
                    <Edit2 className="size-3.5" />
                    <span>Edit Profile</span>
                  </Button>
                </div>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* ─── Status Change Confirmation Dialog ─── */}
      <Dialog
        open={!!statusConfirmClient}
        onOpenChange={(open) => {
          if (!open && !isPending) {
            setStatusConfirmClient(null);
            setStatusError("");
          }
        }}
      >
        <DialogContent className="w-[calc(100%-2rem)] sm:max-w-lg overflow-y-auto overflow-x-hidden p-6 sm:p-7">
          {statusConfirmClient && (
            <div className="space-y-5 w-full min-w-0">
              <DialogHeader className="text-left space-y-2">
                <div className="flex items-center gap-3">
                  <span
                    className={`flex size-10 items-center justify-center rounded-xl ring-1 ring-inset ${
                      statusConfirmClient.isActive
                        ? "bg-amber-500/10 text-amber-600 ring-amber-500/20 dark:text-amber-400"
                        : "bg-emerald-500/10 text-emerald-600 ring-emerald-500/20 dark:text-emerald-400"
                    }`}
                  >
                    {statusConfirmClient.isActive ? (
                      <AlertTriangle className="size-5" />
                    ) : (
                      <CheckCircle2 className="size-5" />
                    )}
                  </span>
                  <div>
                    <DialogTitle className="text-lg font-bold text-foreground">
                      {statusConfirmClient.isActive
                        ? "Deactivate Client Profile"
                        : "Activate Client Profile"}
                    </DialogTitle>
                    <DialogDescription className="text-xs text-muted-foreground">
                      {statusConfirmClient.name} ({statusConfirmClient.clientCode})
                    </DialogDescription>
                  </div>
                </div>
              </DialogHeader>

              {/* Impact Overview */}
              {statusConfirmClient.isActive ? (
                <div className="space-y-3">
                  <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-3.5 text-xs text-amber-800 dark:text-amber-300">
                    <p className="font-semibold">Governance &amp; Contracting Notice:</p>
                    <p className="mt-1 leading-relaxed text-amber-700 dark:text-amber-400">
                      Deactivating this client profile will immediately prevent new delivery project
                      contracting and timesheet bookings under this account.
                    </p>
                  </div>

                  <div className="rounded-xl border border-border bg-muted/30 p-3.5 text-xs space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-muted-foreground">Active Delivery Projects:</span>
                      <span className="font-display font-bold tabular-nums text-foreground">
                        {statusConfirmClient.projects?.length || 0}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-muted-foreground">Operating Country / Currency:</span>
                      <span className="font-medium text-foreground">
                        {statusConfirmClient.country?.name} ({statusConfirmClient.currency})
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-muted-foreground">Audit Trail:</span>
                      <span className="font-medium text-foreground">
                        Historical timesheets and invoice records remain intact.
                      </span>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3.5 text-xs text-emerald-800 dark:text-emerald-300">
                    <p className="font-semibold">Reactivating Client Account:</p>
                    <p className="mt-1 leading-relaxed text-emerald-700 dark:text-emerald-400">
                      This client profile will immediately become active and available for project
                      provisioning, rate card assignments, and timesheet logging.
                    </p>
                  </div>

                  <div className="rounded-xl border border-border bg-muted/30 p-3.5 text-xs space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-muted-foreground">Billing Model:</span>
                      <span className="font-medium text-foreground">
                        {statusConfirmClient.billingModel.name}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-muted-foreground">Liaison Contacts:</span>
                      <span className="font-medium text-foreground">
                        {statusConfirmClient.contacts?.length || 0} on file
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {statusError && (
                <div
                  role="alert"
                  className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive"
                >
                  {statusError}
                </div>
              )}

              <DialogFooter className="mx-0 mb-0 mt-6 flex flex-row items-center justify-end gap-2 border-t border-border pt-4 bg-transparent p-0 w-full">
                <Button
                  type="button"
                  variant="outline"
                  disabled={isPending}
                  onClick={() => {
                    setStatusConfirmClient(null);
                    setStatusError("");
                  }}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  variant={statusConfirmClient.isActive ? "destructive" : "default"}
                  disabled={isPending}
                  onClick={() => confirmToggleClientStatus(statusConfirmClient)}
                  className="gap-1.5 font-semibold"
                >
                  {isPending && <Loader2 className="size-3.5 animate-spin" />}
                  <span>
                    {statusConfirmClient.isActive
                      ? "Yes, Deactivate Client"
                      : "Yes, Activate Client"}
                  </span>
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* ─── Client Provisioning & Edit Modal (CRUD Dialog) ─── */}
      <Dialog open={isModalOpen} onOpenChange={(open) => !isPending && setIsModalOpen(open)}>
        <DialogContent className="w-[calc(100%-2rem)] sm:max-w-3xl md:max-w-4xl max-h-[90dvh] overflow-y-auto overflow-x-hidden p-6 sm:p-7">
          <DialogHeader className="text-left">
            <DialogTitle className="flex items-center gap-2 text-lg font-bold">
              <Building2 className="size-5 text-primary" />
              <span>
                {editClientId ? "Edit Client Profile" : "Register New Client Profile"}
              </span>
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Define corporate identification, default currency,
              and liaison contacts.
            </DialogDescription>
          </DialogHeader>

          <form
            onSubmit={customForm.handleSubmit(handleSubmit)}
            className="space-y-5 pt-2"
          >
            {/* Core Client Data Grid */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className={FIELD_LABEL}>Client Code (Unique) *</label>
                <input
                  type="text"
                  required
                  value={formData.clientCode}
                  readOnly={!!editClientId}
                  aria-describedby="client-code-help"
                  onChange={(e) =>
                    setFormData((p) => ({
                      ...p,
                      clientCode: e.target.value.toUpperCase(),
                    }))
                  }
                  placeholder="e.g. ACME-CORP"
                  className={INPUT_CLASS}
                />
                <p id="client-code-help" className="mt-1 text-[11px] text-muted-foreground">
                  {editClientId ? "Client code cannot be changed after registration." : "Unique identifier used in project codes and invoicing."}
                </p>
              </div>

              <div>
                <label className={FIELD_LABEL}>Client Display Name *</label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) =>
                    setFormData((p) => ({ ...p, name: e.target.value }))
                  }
                  placeholder="e.g. Acme Corporation"
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label className={FIELD_LABEL}>Legal Entity Name</label>
                <input
                  type="text"
                  value={formData.legalName ?? ""}
                  onChange={(e) =>
                    setFormData((p) => ({ ...p, legalName: e.target.value }))
                  }
                  placeholder="e.g. Acme Global Services LLC"
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label className={FIELD_LABEL}>Operating Country *</label>
                <select
                  value={formData.countryId}
                  onChange={(e) => handleCountryChange(e.target.value)}
                  className={INPUT_CLASS}
                >
                  {countries.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.currency})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className={FIELD_LABEL}>Currency ISO (3 Letters) *</label>
                <input
                  type="text"
                  required
                  maxLength={3}
                  value={formData.currency}
                  onChange={(e) =>
                    setFormData((p) => ({
                      ...p,
                      currency: e.target.value.toUpperCase(),
                    }))
                  }
                  placeholder="USD"
                  className={INPUT_CLASS}
                />
              </div>

              {editClientId && (
              <div>
                <div className="flex items-baseline justify-between gap-2">
                  <label htmlFor="client-billing-model" className={FIELD_LABEL}>
                    Default Billing Model *
                  </label>
                  <Link
                    href="/dashboard/finance/lookups?section=billingModels"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[11px] font-medium text-primary hover:underline"
                  >
                    Manage
                  </Link>
                </div>
                <select
                  id="client-billing-model"
                  value={formData.billingModelId}
                  onChange={(e) =>
                    setFormData((p) => ({
                      ...p,
                      billingModelId: e.target.value,
                    }))
                  }
                  className={INPUT_CLASS}
                >
                  {selectableBillingModels(
                    billingModels,
                    clients.find((c) => c.id === editClientId)?.billingModelId
                  ).map((model) => (
                    <option key={model.id} value={model.id}>
                      {billingModelOptionLabel(model)}
                    </option>
                  ))}
                </select>
              </div>
              )}
            </div>

            {/* Active Toggle */}
            <div className="flex items-center gap-2 pt-1">
              <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-foreground">
                <input
                  type="checkbox"
                  checked={formData.isActive}
                  onChange={(e) =>
                    setFormData((p) => ({ ...p, isActive: e.target.checked }))
                  }
                  className="size-4 rounded border-input text-primary focus:ring-primary/40"
                />
                <span>Account is Active and Available for Project Contracting</span>
              </label>
            </div>

            {/* Liaison Contacts Section */}
            <div className="border-t border-border pt-4">
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-foreground">
                    Client Liaison Contacts
                  </h4>
                  <p className="text-[11px] text-muted-foreground">
                    Designate at least one contact with primary communication authority.
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleAddContact}
                  className="gap-1 text-xs"
                >
                  <Plus className="size-3.5" /> Add Contact
                </Button>
              </div>

              <div className="wp-scroll max-h-56 space-y-3 overflow-y-auto overflow-x-hidden pr-1 w-full min-w-0">
                {formData.contacts.map((contact, index) => (
                  <div
                    key={index}
                    className="relative space-y-3 rounded-xl border border-border bg-muted/20 p-3.5"
                  >
                    <button
                      type="button"
                      onClick={() => handleRemoveContact(index)}
                      aria-label="Remove contact"
                      className="absolute right-3 top-3 text-muted-foreground transition hover:text-destructive"
                    >
                      <X className="size-4" />
                    </button>

                    <div className="grid grid-cols-1 gap-3 pr-6 sm:grid-cols-2">
                      <div>
                        <input
                          type="text"
                          required
                          value={contact.name}
                          onChange={(e) =>
                            handleContactChange(index, "name", e.target.value)
                          }
                          placeholder="Contact full name *"
                          className={INPUT_CLASS}
                        />
                      </div>
                      <div>
                        <input
                          type="text"
                          value={contact.designation ?? ""}
                          onChange={(e) =>
                            handleContactChange(index, "designation", e.target.value)
                          }
                          placeholder="Designation (e.g. VP Procurement)"
                          className={INPUT_CLASS}
                        />
                      </div>
                      <div>
                        <input
                          type="email"
                          required
                          value={contact.email}
                          onChange={(e) =>
                            handleContactChange(index, "email", e.target.value)
                          }
                          placeholder="Email address *"
                          className={INPUT_CLASS}
                        />
                      </div>
                      <div>
                        <input
                          type="text"
                          value={contact.phone ?? ""}
                          onChange={(e) =>
                            handleContactChange(index, "phone", e.target.value)
                          }
                          placeholder="Direct phone number"
                          className={INPUT_CLASS}
                        />
                      </div>
                    </div>

                    <div className="flex items-center gap-5 pt-1 text-xs text-muted-foreground">
                      <label className="flex cursor-pointer items-center gap-1.5 font-medium">
                        <input
                          type="radio"
                          name="primaryContact"
                          checked={contact.isPrimary}
                          onChange={() =>
                            handleContactChange(index, "isPrimary", true)
                          }
                          className="size-3.5 text-primary focus:ring-primary/40"
                        />
                        <span className={contact.isPrimary ? "font-semibold text-primary" : ""}>
                          Primary Liaison
                        </span>
                      </label>

                      <label className="flex cursor-pointer items-center gap-1.5">
                        <input
                          type="checkbox"
                          checked={contact.isActive}
                          onChange={(e) =>
                            handleContactChange(index, "isActive", e.target.checked)
                          }
                          className="size-3.5 rounded border-input text-primary focus:ring-primary/40"
                        />
                        <span>Active Contact</span>
                      </label>
                    </div>
                  </div>
                ))}

                {formData.contacts.length === 0 && (
                  <div className="rounded-xl border border-dashed border-border py-4 text-center text-xs italic text-muted-foreground">
                    No contacts declared yet. Click &ldquo;Add Contact&rdquo; above.
                  </div>
                )}
              </div>
            </div>

            {/* Custom Attributes Section */}
            <CustomFieldsEditor customForm={customForm} isPending={isPending} entityLabel="client" inputClass={INPUT_CLASS} />

            {/* Error & Success Banners */}
            {errorMsg && (
              <div
                role="alert"
                className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive"
              >
                {errorMsg}
              </div>
            )}
            {successMsg && (
              <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                {successMsg}
              </div>
            )}

            <DialogFooter className="mx-0 mb-0 mt-6 flex flex-row items-center justify-end gap-2 border-t border-border pt-4 bg-transparent p-0 w-full">
              <Button
                type="button"
                variant="outline"
                disabled={isPending}
                onClick={() => setIsModalOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isPending}
                className="gap-1.5 bg-primary font-semibold"
              >
                {isPending && <Loader2 className="size-3.5 animate-spin" />}
                <span>{editClientId ? "Update Profile" : "Register Client"}</span>
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
