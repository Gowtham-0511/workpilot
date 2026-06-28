"use client";

import React, { useState, useTransition } from "react";
import { upsertClient } from "../actions/admin";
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
} from "lucide-react";

interface ClientManagementClientProps {
  initialClients: any[];
  countries: any[];
}

const inputClass =
  "w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 transition";

const fieldLabel =
  "mb-1 block text-[10px] font-bold uppercase tracking-wider text-muted-foreground";

export default function ClientManagementClient({
  initialClients,
  countries,
}: ClientManagementClientProps) {
  const [clients, setClients] = useState(initialClients);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [isPending, startTransition] = useTransition();

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const [editClientId, setEditClientId] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    clientCode: "",
    name: "",
    legalName: "",
    countryId: countries[0]?.id || "",
    currency: countries[0]?.currency || "USD",
    billingModel: "TIME_AND_MATERIAL",
    isActive: true,
    contacts: [] as any[],
  });

  const filteredClients = clients.filter((c) => {
    const matchesSearch =
      c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.clientCode.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (c.legalName &&
        c.legalName.toLowerCase().includes(searchTerm.toLowerCase()));

    const matchesStatus =
      statusFilter === "ALL" ||
      (statusFilter === "ACTIVE" ? c.isActive : !c.isActive);

    return matchesSearch && matchesStatus;
  });

  const openAddModal = () => {
    setEditClientId(null);
    setFormData({
      clientCode: "",
      name: "",
      legalName: "",
      countryId: countries[0]?.id || "",
      currency: countries[0]?.currency || "USD",
      billingModel: "TIME_AND_MATERIAL",
      isActive: true,
      contacts: [],
    });
    setErrorMsg("");
    setSuccessMsg("");
    setIsModalOpen(true);
  };

  const openEditModal = (client: any) => {
    setEditClientId(client.id);
    setFormData({
      clientCode: client.clientCode,
      name: client.name,
      legalName: client.legalName || "",
      countryId: client.countryId,
      currency: client.currency,
      billingModel: client.billingModel,
      isActive: client.isActive,
      contacts:
        client.contacts?.map((c: any) => ({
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
      currency: selectedCountry?.currency || "USD",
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

  const handleContactChange = (index: number, field: string, value: any) => {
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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");

    if (!formData.clientCode || !formData.name) {
      setErrorMsg("Client code and name are required.");
      return;
    }

    for (const c of formData.contacts) {
      if (!c.name || !c.email) {
        setErrorMsg("Every contact card needs a name and an email.");
        return;
      }
    }

    startTransition(async () => {
      const res = await upsertClient({
        id: editClientId || undefined,
        ...formData,
      });

      if (res.success) {
        setSuccessMsg(
          editClientId ? "Client profile updated." : "Client profile registered."
        );
        setTimeout(() => {
          setIsModalOpen(false);
          window.location.reload();
        }, 900);
      } else {
        setErrorMsg(res.error || "Failed to save client.");
      }
    });
  };

  return (
    <div className="space-y-6">
      {/* Controls */}
      <div className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative max-w-sm flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search code, name, or legal title..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              aria-label="Search clients"
              className="w-full rounded-lg border border-input bg-background py-2 pl-10 pr-4 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 transition"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by status"
            className="rounded-lg border border-input bg-background px-3 py-2 text-xs font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 transition"
          >
            <option value="ALL">All Clients</option>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
          </select>
        </div>

        <button
          onClick={openAddModal}
          className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-sm transition hover:bg-primary/90"
        >
          <Plus className="size-4" /> Register Client
        </button>
      </div>

      {/* Grid of Clients */}
      {filteredClients.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card/50 py-14 text-center">
          <Users className="mx-auto size-7 text-muted-foreground/50" />
          <p className="mt-3 text-sm font-medium text-muted-foreground">
            No clients match your search.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {filteredClients.map((client) => {
            const primaryContact = client.contacts?.find(
              (c: any) => c.isPrimary
            );
            return (
              <div
                key={client.id}
                className="flex flex-col justify-between rounded-2xl border border-border bg-card p-6 shadow-sm transition hover:border-primary/30 hover:shadow-md"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <span className="inline-block rounded border border-primary/15 bg-primary/5 px-2 py-0.5 font-mono text-xs font-bold text-primary">
                        {client.clientCode}
                      </span>
                      <h3 className="mt-2 text-lg font-bold text-foreground">
                        {client.name}
                      </h3>
                      {client.legalName && (
                        <p className="text-xs italic text-muted-foreground">
                          Legal: {client.legalName}
                        </p>
                      )}
                    </div>
                    <button
                      onClick={() => openEditModal(client)}
                      className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-border bg-muted/40 px-2.5 py-1 text-xs font-semibold text-foreground transition hover:bg-muted"
                    >
                      <Edit2 className="size-3.5" /> Edit
                    </button>
                  </div>

                  {/* Primary Contact Details */}
                  <div className="mt-5 space-y-2 rounded-xl border border-border bg-muted/30 p-4">
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                      <User className="size-3.5 text-primary" />
                      <span>Primary Liaison Contact</span>
                    </div>
                    {primaryContact ? (
                      <div className="space-y-1 text-xs">
                        <div className="font-bold text-foreground">
                          {primaryContact.name}
                        </div>
                        {primaryContact.designation && (
                          <div className="text-muted-foreground">
                            {primaryContact.designation}
                          </div>
                        )}
                        <div className="flex flex-wrap items-center gap-3 pt-1 text-muted-foreground">
                          <span className="flex items-center gap-1">
                            <Mail className="size-3" /> {primaryContact.email}
                          </span>
                          {primaryContact.phone && (
                            <span className="flex items-center gap-1">
                              <Phone className="size-3" /> {primaryContact.phone}
                            </span>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="text-xs italic text-muted-foreground">
                        No primary contact set.
                      </div>
                    )}
                  </div>

                  {/* Meta details */}
                  <div className="mt-5 grid grid-cols-2 gap-4 text-xs">
                    <div>
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                        Region
                      </span>
                      <span className="font-medium text-foreground">
                        {client.country?.name}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                        Currency &amp; Billing
                      </span>
                      <span className="font-medium text-foreground">
                        {client.currency} ({client.billingModel})
                      </span>
                    </div>
                  </div>
                </div>

                <div className="mt-6 flex items-center justify-between border-t border-border pt-4 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1.5">
                    <Users className="size-3.5" />
                    {client.projects?.length || 0} Registered{" "}
                    {client.projects?.length === 1 ? "Project" : "Projects"}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1.5 font-semibold ${
                      client.isActive
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-muted-foreground"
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
            aria-label={
              editClientId ? "Edit client profile" : "Register client profile"
            }
            onClick={(e) => e.stopPropagation()}
            className="wp-rise max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-border bg-card p-6 shadow-2xl"
          >
            <div className="mb-5 flex items-center justify-between border-b border-border pb-3">
              <h3 className="flex items-center gap-2 text-base font-semibold text-foreground">
                <Users className="size-4.5 text-primary" />
                {editClientId ? "Edit Client Profile" : "Register Client Profile"}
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
                  <label className={fieldLabel}>Client Code (unique) *</label>
                  <input
                    type="text"
                    required
                    value={formData.clientCode}
                    onChange={(e) =>
                      setFormData((p) => ({
                        ...p,
                        clientCode: e.target.value.toUpperCase(),
                      }))
                    }
                    placeholder="MICROSOFT"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={fieldLabel}>Client Name *</label>
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) =>
                      setFormData((p) => ({ ...p, name: e.target.value }))
                    }
                    placeholder="Microsoft Corporation"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={fieldLabel}>Legal Name</label>
                  <input
                    type="text"
                    value={formData.legalName}
                    onChange={(e) =>
                      setFormData((p) => ({ ...p, legalName: e.target.value }))
                    }
                    placeholder="Microsoft India Pvt Ltd"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={fieldLabel}>Operating Country *</label>
                  <select
                    value={formData.countryId}
                    onChange={(e) => handleCountryChange(e.target.value)}
                    className={inputClass}
                  >
                    {countries.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={fieldLabel}>Currency ISO *</label>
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
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={fieldLabel}>Default Billing Model *</label>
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
                Mark as Active Client
              </label>

              {/* Contacts Subform */}
              <div className="mt-2 border-t border-border pt-4">
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-primary">
                    Client Liaison Contacts
                  </span>
                  <button
                    type="button"
                    onClick={handleAddContact}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-border bg-muted/40 px-2 py-1 text-[10px] font-bold text-foreground transition hover:bg-muted"
                  >
                    <Plus className="size-3" /> Add Contact Card
                  </button>
                </div>

                <div className="wp-scroll max-h-52 space-y-3 overflow-y-auto pr-1">
                  {formData.contacts.map((contact, index) => (
                    <div
                      key={index}
                      className="relative space-y-3 rounded-xl border border-border bg-muted/30 p-3"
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
                        <input
                          type="text"
                          required
                          value={contact.name}
                          onChange={(e) =>
                            handleContactChange(index, "name", e.target.value)
                          }
                          placeholder="Contact full name *"
                          className={inputClass}
                        />
                        <input
                          type="text"
                          value={contact.designation}
                          onChange={(e) =>
                            handleContactChange(
                              index,
                              "designation",
                              e.target.value
                            )
                          }
                          placeholder="Designation (e.g. Procurement Lead)"
                          className={inputClass}
                        />
                        <input
                          type="email"
                          required
                          value={contact.email}
                          onChange={(e) =>
                            handleContactChange(index, "email", e.target.value)
                          }
                          placeholder="Liaison email address *"
                          className={inputClass}
                        />
                        <input
                          type="text"
                          value={contact.phone}
                          onChange={(e) =>
                            handleContactChange(index, "phone", e.target.value)
                          }
                          placeholder="Liaison direct phone"
                          className={inputClass}
                        />
                      </div>

                      <div className="flex items-center gap-4 text-[11px] text-muted-foreground">
                        <label className="flex cursor-pointer items-center gap-1.5">
                          <input
                            type="checkbox"
                            checked={contact.isPrimary}
                            onChange={(e) =>
                              handleContactChange(
                                index,
                                "isPrimary",
                                e.target.checked
                              )
                            }
                            className="size-3.5 rounded border-input accent-primary"
                          />
                          <span>Primary liaison</span>
                        </label>
                        <label className="flex cursor-pointer items-center gap-1.5">
                          <input
                            type="checkbox"
                            checked={contact.isActive}
                            onChange={(e) =>
                              handleContactChange(
                                index,
                                "isActive",
                                e.target.checked
                              )
                            }
                            className="size-3.5 rounded border-input accent-primary"
                          />
                          <span>Active contact</span>
                        </label>
                      </div>
                    </div>
                  ))}
                  {formData.contacts.length === 0 && (
                    <div className="rounded-xl border border-dashed border-border py-4 text-center text-xs italic text-muted-foreground">
                      No liaison contacts declared.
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
                  Save Client
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
