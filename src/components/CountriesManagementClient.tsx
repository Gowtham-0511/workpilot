"use client";

import React, { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { upsertCountry, addHoliday, deleteHoliday } from "../actions/admin";
import {
  Plus,
  Edit2,
  Loader2,
  Globe,
  Calendar,
  Trash2,
  CheckCircle2,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { lettersOnly, supportedTimeZones, weeklyHoursFor } from "@/lib/countries/rules";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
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

interface CountriesManagementClientProps {
  countries: any[];
}

const fieldLabel =
  "font-clock text-[0.6rem] uppercase tracking-[0.16em] text-muted-foreground";

export default function CountriesManagementClient({
  countries,
}: CountriesManagementClientProps) {
  const router = useRouter();
  // Keep only the id in state so the panel shows fresh data after router.refresh().
  const [selectedCountryId, setSelectedCountryId] = useState<string | null>(countries[0]?.id ?? null);
  const selectedCountry = countries.find((c) => c.id === selectedCountryId) ?? countries[0] ?? null;
  const setSelectedCountry = (c: { id: string }) => setSelectedCountryId(c.id);
  const timeZoneOptions = useMemo(() => {
    const zones = supportedTimeZones();
    return zones.map((zone) => ({ value: zone, label: zone.replace(/_/g, " ") }));
  }, []);
  const [isPending, startTransition] = useTransition();

  // Country Modal
  const [isCountryModalOpen, setIsCountryModalOpen] = useState(false);
  const [editCountryId, setEditCountryId] = useState<string | null>(null);
  const [countryForm, setCountryForm] = useState({
    code: "",
    name: "",
    currency: "",
    timezone: "UTC",
    dateFormat: "YYYY-MM-DD",
    timeFormat: "HH:mm:ss",
    isActive: true,
    workingDays: 5,
    workingHoursPerDay: 8,
    weekStart: "MONDAY",
    allowOvertime: false,
    weekendDays: "SATURDAY,SUNDAY",
  });
  const computedWeeklyHours = weeklyHoursFor(countryForm.workingDays, countryForm.workingHoursPerDay);

  // Holiday Modal
  const [isHolidayModalOpen, setIsHolidayModalOpen] = useState(false);
  const [holidayForm, setHolidayForm] = useState({
    holidayName: "",
    holidayDate: new Date().toISOString().split("T")[0],
    isOptional: false,
  });

  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const openAddCountry = () => {
    setEditCountryId(null);
    setCountryForm({
      code: "",
      name: "",
      currency: "",
      timezone: "UTC",
      dateFormat: "YYYY-MM-DD",
      timeFormat: "HH:mm:ss",
      isActive: true,
      workingDays: 5,
      workingHoursPerDay: 8,
      weekStart: "MONDAY",
      allowOvertime: false,
      weekendDays: "SATURDAY,SUNDAY",
    });
    setErrorMsg("");
    setSuccessMsg("");
    setIsCountryModalOpen(true);
  };

  const openEditCountry = (c: any) => {
    setEditCountryId(c.id);
    const policy = c.policies[0] || {};
    setCountryForm({
      code: c.code,
      name: c.name,
      currency: c.currency,
      timezone: c.timezone,
      dateFormat: c.dateFormat,
      timeFormat: c.timeFormat,
      isActive: c.isActive,
      workingDays: policy.workingDays || 5,
      workingHoursPerDay: Number(policy.workingHoursPerDay) || 8,
      weekStart: policy.weekStart || "MONDAY",
      allowOvertime: policy.allowOvertime || false,
      weekendDays: policy.weekendDays || "SATURDAY,SUNDAY",
    });
    setErrorMsg("");
    setSuccessMsg("");
    setIsCountryModalOpen(true);
  };

  const handleCountrySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");

    if (!countryForm.code || !countryForm.name.trim() || !countryForm.currency) {
      setErrorMsg("Please fill in code, name, and currency.");
      return;
    }
    if (countryForm.code.length !== 2 || countryForm.currency.length !== 3) {
      setErrorMsg("Country code needs 2 letters and currency code needs 3 letters.");
      return;
    }

    startTransition(async () => {
      const res = await upsertCountry({
        id: editCountryId || undefined,
        ...countryForm,
        weekStart: countryForm.weekStart as any,
      });

      if (res.success) {
        setSuccessMsg(
          editCountryId ? "Country policy updated!" : "Country policy created!"
        );
        setTimeout(() => {
          setIsCountryModalOpen(false);
          router.refresh();
        }, 800);
      } else {
        setErrorMsg(res.error || "Failed to save country policy.");
      }
    });
  };

  const handleHolidaySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");

    if (!holidayForm.holidayName.trim()) {
      setErrorMsg("Holiday name is required.");
      return;
    }
    if (!holidayForm.holidayDate) {
      setErrorMsg("Holiday date is required.");
      return;
    }

    startTransition(async () => {
      const res = await addHoliday({
        countryId: selectedCountry.id,
        ...holidayForm,
      });

      if (res.success) {
        setSuccessMsg("Holiday added successfully!");
        setTimeout(() => {
          setIsHolidayModalOpen(false);
          router.refresh();
        }, 800);
      } else {
        setErrorMsg(res.error || "Failed to add holiday.");
      }
    });
  };

  const handleDeleteHoliday = (holidayId: string) => {
    if (!confirm("Are you sure you want to delete this holiday?")) return;

    startTransition(async () => {
      const res = await deleteHoliday(holidayId);
      if (res.success) {
        router.refresh();
      } else {
        alert(res.error || "Failed to delete holiday");
      }
    });
  };

  const [holidayYearFilter, setHolidayYearFilter] = useState<string>(
    String(new Date().getFullYear())
  );

  const activePolicy = selectedCountry?.policies[0] || {};
  const holidaysList = selectedCountry?.holidays || [];

  const currentYear = new Date().getFullYear();
  const nextYear = currentYear + 1;

  // Extract all unique years from holidays, plus ensure current and next year are included
  const availableYears = React.useMemo(() => {
    const yearsSet = new Set<number>([currentYear, nextYear]);
    holidaysList.forEach((h: any) => {
      const y = new Date(h.holidayDate).getFullYear();
      if (!isNaN(y)) {
        yearsSet.add(y);
      }
    });
    return Array.from(yearsSet).sort((a, b) => a - b);
  }, [holidaysList, currentYear, nextYear]);

  // Filter and sort holidays chronologically
  const filteredHolidays = React.useMemo(() => {
    let list = [...holidaysList];
    if (holidayYearFilter !== "ALL") {
      const targetYear = parseInt(holidayYearFilter, 10);
      list = list.filter((h: any) => {
        const y = new Date(h.holidayDate).getFullYear();
        return y === targetYear;
      });
    }
    return list.sort(
      (a: any, b: any) =>
        new Date(a.holidayDate).getTime() - new Date(b.holidayDate).getTime()
    );
  }, [holidaysList, holidayYearFilter]);

  const policyTiles = [
    { label: "Working Days", value: `${activePolicy.workingDays ?? 0}` },
    {
      label: "Hours / Day",
      value: `${Number(activePolicy.workingHoursPerDay) || 0}`,
    },
    {
      label: "Weekly Hours",
      value: `${Number(activePolicy.weeklyHours) || 0}`,
    },
    {
      label: "Week Starts",
      value: activePolicy.weekStart
        ? activePolicy.weekStart.charAt(0) +
          activePolicy.weekStart.slice(1).toLowerCase()
        : "—",
    },
    {
      label: "Weekend Days",
      value: activePolicy.weekendDays || "—",
    },
    {
      label: "Overtime",
      value: activePolicy.allowOvertime ? "Allowed" : "Not allowed",
      accent: activePolicy.allowOvertime
        ? "text-success"
        : "text-muted-foreground",
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
      {/* Countries List */}
      <div className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <h3 className="font-clock text-[0.66rem] uppercase tracking-[0.16em] text-muted-foreground">
            Countries · {countries.length}
          </h3>
          <Button size="sm" onClick={openAddCountry}>
            <Plus /> Add
          </Button>
        </div>

        <div className="space-y-1 rounded-xl border border-border bg-card p-2 shadow-sm">
          {countries.length === 0 ? (
            <p className="px-3 py-6 text-center text-xs text-muted-foreground">
              No countries configured.
            </p>
          ) : (
            countries.map((c) => {
              const isSelected = selectedCountry?.id === c.id;
              return (
                <div
                  key={c.id}
                  onClick={() => setSelectedCountry(c)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setSelectedCountry(c);
                    }
                  }}
                  className={cn(
                    "group flex cursor-pointer items-center justify-between rounded-lg border px-3 py-2.5 transition-colors",
                    isSelected
                      ? "border-primary/30 bg-primary/10"
                      : "border-transparent text-muted-foreground hover:bg-accent hover:text-foreground"
                  )}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <Globe
                      className={cn(
                        "size-4 shrink-0",
                        isSelected ? "text-primary" : "text-muted-foreground/80"
                      )}
                    />
                    <div className="flex min-w-0 flex-col">
                      <span
                        className={cn(
                          "truncate text-sm font-medium",
                          isSelected ? "text-foreground" : ""
                        )}
                      >
                        {c.name}
                      </span>
                      <span className="font-clock text-[0.6rem] uppercase tracking-[0.12em] text-muted-foreground">
                        {c.code} · {c.currency}
                      </span>
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Edit ${c.name}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      openEditCountry(c);
                    }}
                    className="shrink-0 text-muted-foreground hover:text-foreground"
                  >
                    <Edit2 />
                  </Button>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Selected Country Details (Policy & Holidays) */}
      <div className="space-y-5 lg:col-span-2">
        {selectedCountry ? (
          <>
            {/* Policy Segment */}
            <div className="rounded-xl border border-border bg-card p-5 shadow-sm sm:p-6">
              <div className="mb-5 flex items-start justify-between gap-3 border-b border-border pb-4">
                <div>
                  <h3 className="font-display text-lg font-semibold text-foreground">
                    {selectedCountry.name} working policy
                  </h3>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Default timesheet bounds and working-hour validation limits.
                  </p>
                </div>
                <Button
                  size="sm"
                  onClick={() => openEditCountry(selectedCountry)}
                  aria-label={`Edit ${selectedCountry.name} working policy`}
                >
                  <Edit2 /> Edit Policy
                </Button>
              </div>

              {/* Policy tiles */}
              <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-border bg-border sm:grid-cols-3">
                {policyTiles.map((tile) => (
                  <div
                    key={tile.label}
                    className="flex flex-col gap-1 bg-card px-4 py-3"
                  >
                    <span className={fieldLabel}>{tile.label}</span>
                    <span
                      className={cn(
                        "truncate font-display text-base font-semibold",
                        tile.accent ?? "text-foreground"
                      )}
                      title={tile.value}
                    >
                      {tile.value}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Holiday Calendar Segment */}
            <div className="rounded-xl border border-border bg-card p-5 shadow-sm sm:p-6">
              <div className="mb-4 flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h3 className="flex items-center gap-2 font-display text-lg font-semibold text-foreground">
                    <Calendar className="size-5 text-primary" />
                    Holiday calendar · {holidaysList.length}
                  </h3>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Holidays subtract from a user&apos;s expected weekly hours.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button size="sm" onClick={() => setIsHolidayModalOpen(true)}>
                    <Plus /> Add Holiday
                  </Button>
                </div>
              </div>

              {/* Year Filters */}
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-border/80 bg-muted/30 p-1">
                  {availableYears.map((year) => {
                    const isSelected = holidayYearFilter === String(year);
                    const yearCount = holidaysList.filter(
                      (h: any) =>
                        new Date(h.holidayDate).getFullYear() === year
                    ).length;
                    const isCurrent = year === currentYear;
                    const isNext = year === nextYear;

                    return (
                      <button
                        key={year}
                        type="button"
                        onClick={() => setHolidayYearFilter(String(year))}
                        className={cn(
                          "flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-all",
                          isSelected
                            ? "bg-background text-foreground shadow-sm font-semibold"
                            : "text-muted-foreground hover:text-foreground hover:bg-background/50"
                        )}
                      >
                        <span>{year}</span>
                        {isCurrent && (
                          <span className="text-[0.65rem] opacity-75 font-normal">
                            (Current)
                          </span>
                        )}
                        {isNext && (
                          <span className="text-[0.65rem] opacity-75 font-normal">
                            (Next)
                          </span>
                        )}
                        <span
                          className={cn(
                            "ml-0.5 rounded-full px-1.5 py-0.2 text-[0.65rem] font-clock",
                            isSelected
                              ? "bg-primary/10 text-primary font-semibold"
                              : "bg-muted text-muted-foreground"
                          )}
                        >
                          {yearCount}
                        </span>
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => setHolidayYearFilter("ALL")}
                    className={cn(
                      "flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-all",
                      holidayYearFilter === "ALL"
                        ? "bg-background text-foreground shadow-sm font-semibold"
                        : "text-muted-foreground hover:text-foreground hover:bg-background/50"
                    )}
                  >
                    <span>All Years</span>
                    <span
                      className={cn(
                        "ml-0.5 rounded-full px-1.5 py-0.2 text-[0.65rem] font-clock",
                        holidayYearFilter === "ALL"
                          ? "bg-primary/10 text-primary font-semibold"
                          : "bg-muted text-muted-foreground"
                      )}
                    >
                      {holidaysList.length}
                    </span>
                  </button>
                </div>

                <div className="text-xs text-muted-foreground font-clock">
                  Showing {filteredHolidays.length} of {holidaysList.length}{" "}
                  {filteredHolidays.length === 1 ? "holiday" : "holidays"}
                </div>
              </div>

              {holidaysList.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border py-10 text-center text-xs text-muted-foreground">
                  No holidays configured for this region yet.
                </div>
              ) : filteredHolidays.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border py-10 text-center text-xs text-muted-foreground">
                  No holidays configured for {holidayYearFilter} in this region.
                </div>
              ) : (
                <div className="overflow-hidden rounded-xl border border-border">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-muted/40 hover:bg-muted/40">
                        <TableHead className="font-clock text-[0.6rem] uppercase tracking-[0.12em] text-muted-foreground">
                          Holiday
                        </TableHead>
                        <TableHead className="font-clock text-[0.6rem] uppercase tracking-[0.12em] text-muted-foreground">
                          Date
                        </TableHead>
                        <TableHead className="font-clock text-[0.6rem] uppercase tracking-[0.12em] text-muted-foreground">
                          Type
                        </TableHead>
                        <TableHead className="text-right font-clock text-[0.6rem] uppercase tracking-[0.12em] text-muted-foreground">
                          Actions
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredHolidays.map((h: any) => (
                        <TableRow key={h.id} className="border-border">
                          <TableCell className="font-medium text-foreground">
                            {h.holidayName}
                          </TableCell>
                          <TableCell className="font-clock text-xs text-muted-foreground">
                            {new Date(h.holidayDate).toLocaleDateString(undefined, {
                              year: "numeric",
                              month: "short",
                              day: "numeric",
                              weekday: "short",
                            })}
                          </TableCell>
                          <TableCell>
                            {h.isOptional ? (
                              <Badge
                                variant="outline"
                                className="border-border bg-muted text-muted-foreground"
                              >
                                Optional
                              </Badge>
                            ) : (
                              <Badge
                                variant="outline"
                                className="border-primary/30 bg-primary/10 text-primary"
                              >
                                Public
                              </Badge>
                            )}
                          </TableCell>
                          <TableCell className="text-right">
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              onClick={() => handleDeleteHoliday(h.id)}
                              aria-label={`Delete ${h.holidayName}`}
                              className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                            >
                              <Trash2 />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="flex flex-col items-center gap-1 rounded-xl border border-border bg-card py-16 text-center shadow-sm">
            <Globe className="size-7 text-muted-foreground/40" />
            <p className="text-sm font-medium text-foreground">
              No country selected
            </p>
            <p className="text-xs text-muted-foreground">
              Add a country to configure its policy and holidays.
            </p>
          </div>
        )}
      </div>

      {/* COUNTRY MODAL */}
      <Dialog open={isCountryModalOpen} onOpenChange={setIsCountryModalOpen}>
        <DialogContent className="max-h-[90vh] gap-0 overflow-y-auto p-0 sm:max-w-xl">
          <DialogHeader className="border-b border-border p-6">
            <DialogTitle className="flex items-center gap-2 font-display text-lg">
              <Globe className="size-5 text-primary" />
              {editCountryId ? "Edit country policy" : "Register country policy"}
            </DialogTitle>
            <DialogDescription>
              Set the region&apos;s identity and the working-hour rules used for
              timesheet validation.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCountrySubmit}>
            <div className="space-y-5 p-6">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label className={fieldLabel}>Country Code (ISO) *</Label>
                  <Input
                    required
                    value={countryForm.code}
                    onChange={(e) =>
                      setCountryForm((p) => ({
                        ...p,
                        code: lettersOnly(e.target.value, 2),
                      }))
                    }
                    maxLength={2}
                    inputMode="text"
                    autoCapitalize="characters"
                    pattern="[A-Za-z]{2}"
                    title="Two letters, e.g. IN"
                    placeholder="IN, US, SG"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className={fieldLabel}>Country Name *</Label>
                  <Input
                    required
                    value={countryForm.name}
                    onChange={(e) =>
                      setCountryForm((p) => ({ ...p, name: e.target.value }))
                    }
                    placeholder="India, United States"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className={fieldLabel}>Currency (ISO) *</Label>
                  <Input
                    required
                    value={countryForm.currency}
                    onChange={(e) =>
                      setCountryForm((p) => ({
                        ...p,
                        currency: lettersOnly(e.target.value, 3),
                      }))
                    }
                    maxLength={3}
                    autoCapitalize="characters"
                    pattern="[A-Za-z]{3}"
                    title="Three letters, e.g. INR"
                    placeholder="INR, USD, SGD"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className={fieldLabel}>System Timezone *</Label>
                  <SearchableSelect
                    options={
                      timeZoneOptions.some((o) => o.value === countryForm.timezone)
                        ? timeZoneOptions
                        : [{ value: countryForm.timezone, label: countryForm.timezone }, ...timeZoneOptions]
                    }
                    value={countryForm.timezone}
                    onChange={(zone) => setCountryForm((p) => ({ ...p, timezone: zone || "UTC" }))}
                    placeholder="Select a time zone"
                    searchPlaceholder="Search, e.g. Kolkata or New York"
                    emptyMessage="No matching time zone"
                  />
                </div>
              </div>

              <div className="space-y-4 border-t border-border pt-4">
                <span className={cn(fieldLabel, "block text-primary")}>
                  Validation limits &amp; hours policy
                </span>

                <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label className={fieldLabel}>Working Days / Wk</Label>
                    <Input
                      type="number"
                      min={1}
                      max={7}
                      step={1}
                      value={countryForm.workingDays}
                      onChange={(e) =>
                        setCountryForm((p) => ({
                          ...p,
                          workingDays: Math.min(7, Math.max(1, parseInt(e.target.value) || 5)),
                        }))
                      }
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className={fieldLabel}>Hours / Day</Label>
                    <Input
                      type="number"
                      step="0.5"
                      min={0.5}
                      max={24}
                      value={countryForm.workingHoursPerDay}
                      onChange={(e) =>
                        setCountryForm((p) => ({
                          ...p,
                          workingHoursPerDay: Math.min(24, Math.max(0.5, parseFloat(e.target.value) || 8)),
                        }))
                      }
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className={fieldLabel}>Hours / Wk</Label>
                    <Input
                      type="number"
                      value={computedWeeklyHours}
                      readOnly
                      aria-readonly
                      tabIndex={-1}
                      className="bg-muted/50 text-muted-foreground"
                      title="Calculated as working days × hours per day"
                    />
                    <p className="text-[11px] text-muted-foreground">
                      {countryForm.workingDays} × {countryForm.workingHoursPerDay}h, calculated
                    </p>
                  </div>
                  <div className="space-y-1.5">
                    <Label className={fieldLabel}>Week Starts On</Label>
                    <Select
                      value={countryForm.weekStart}
                      onValueChange={(v) =>
                        setCountryForm((p) => ({ ...p, weekStart: v }))
                      }
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="MONDAY">Monday</SelectItem>
                        <SelectItem value="TUESDAY">Tuesday</SelectItem>
                        <SelectItem value="WEDNESDAY">Wednesday</SelectItem>
                        <SelectItem value="THURSDAY">Thursday</SelectItem>
                        <SelectItem value="FRIDAY">Friday</SelectItem>
                        <SelectItem value="SATURDAY">Saturday</SelectItem>
                        <SelectItem value="SUNDAY">Sunday</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label className={fieldLabel}>Weekend Days</Label>
                    <Input
                      value={countryForm.weekendDays}
                      onChange={(e) =>
                        setCountryForm((p) => ({
                          ...p,
                          weekendDays: e.target.value,
                        }))
                      }
                      placeholder="SATURDAY,SUNDAY"
                    />
                  </div>
                  <label className="flex cursor-pointer select-none items-center gap-2.5 pt-6">
                    <Checkbox
                      checked={countryForm.allowOvertime}
                      onCheckedChange={(checked) =>
                        setCountryForm((p) => ({
                          ...p,
                          allowOvertime: checked === true,
                        }))
                      }
                    />
                    <span className="text-sm font-medium text-foreground">
                      Allow overtime
                    </span>
                  </label>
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
                onClick={() => setIsCountryModalOpen(false)}
                disabled={isPending}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending && <Loader2 className="animate-spin" />}
                Save Policy
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* HOLIDAY MODAL */}
      <Dialog open={isHolidayModalOpen} onOpenChange={setIsHolidayModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 font-display">
              <Calendar className="size-5 text-primary" />
              Add holiday · {selectedCountry?.name}
            </DialogTitle>
            <DialogDescription>
              Holidays reduce the expected weekly hours for users in this region.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleHolidaySubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label className={fieldLabel}>Holiday Title *</Label>
              <Input
                required
                value={holidayForm.holidayName}
                onChange={(e) =>
                  setHolidayForm((p) => ({ ...p, holidayName: e.target.value }))
                }
                placeholder="New Year's Day"
              />
            </div>

            <div className="space-y-1.5">
              <Label className={fieldLabel}>Holiday Date *</Label>
              <Input
                type="date"
                required
                value={holidayForm.holidayDate}
                onChange={(e) =>
                  setHolidayForm((p) => ({ ...p, holidayDate: e.target.value }))
                }
              />
            </div>

            <label className="flex cursor-pointer select-none items-center gap-2.5">
              <Checkbox
                checked={holidayForm.isOptional}
                onCheckedChange={(checked) =>
                  setHolidayForm((p) => ({ ...p, isOptional: checked === true }))
                }
              />
              <span className="text-sm font-medium text-foreground">
                Mark as optional holiday
              </span>
            </label>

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
                onClick={() => setIsHolidayModalOpen(false)}
                disabled={isPending}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending && <Loader2 className="animate-spin" />}
                Register Holiday
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
