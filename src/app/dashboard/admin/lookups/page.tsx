import React from "react";
import { prisma } from "../../../../lib/prisma";
import LookupsManagementClient from "../../../../components/LookupsManagementClient";

export default async function AdminLookupsPage() {
  const [leaves, currencies, countries, shifts, locations, categories] =
    await Promise.all([
      prisma.leaveType.findMany({
        include: {
          country: true,
        },
        orderBy: {
          code: "asc",
        },
      }),
      prisma.currency.findMany({
        orderBy: {
          code: "asc",
        },
      }),
      prisma.country.findMany({
        where: {
          isActive: true,
        },
        orderBy: {
          name: "asc",
        },
      }),
      prisma.shiftOption.findMany({
        orderBy: {
          code: "asc",
        },
      }),
      prisma.locationOption.findMany({
        orderBy: {
          code: "asc",
        },
      }),
      prisma.categoryOption.findMany({
        orderBy: {
          code: "asc",
        },
      }),
    ]);

  const serializedCurrencies = currencies.map((cur) => ({
    ...cur,
    exchangeRate: Number(cur.exchangeRate),
  }));

  // Lookup readouts — the masthead signature for this page.
  const activeLookups =
    leaves.filter((l) => l.isActive).length +
    currencies.filter((c) => c.isActive).length +
    shifts.filter((s) => s.isActive).length +
    locations.filter((l) => l.isActive).length +
    categories.filter((c) => c.isActive).length;

  const readouts = [
    { label: "Leave Types", value: leaves.length },
    { label: "Currencies", value: currencies.length },
    { label: "Timesheet Options", value: shifts.length + locations.length + categories.length },
    { label: "Active", value: activeLookups, accent: "text-success" },
  ];

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <p className="font-clock text-[0.68rem] uppercase tracking-[0.24em] text-muted-foreground">
            System · Lookups
          </p>
          <h1 className="mt-2 font-display text-2xl font-semibold tracking-tight sm:text-3xl">
            System Lookups
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            Manage leave codes and currency exchange rates used across billing and timesheets.
          </p>
        </div>

        {/* Instrument readout strip */}
        <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-border bg-border sm:grid-cols-4 lg:shrink-0">
          {readouts.map((r) => (
            <div
              key={r.label}
              className="flex flex-col gap-1 bg-card px-3 py-3 sm:px-4"
            >
              <dt className="font-clock text-[0.56rem] uppercase tracking-[0.14em] text-muted-foreground">
                {r.label}
              </dt>
              <dd
                className={`font-display text-xl font-semibold tabular-nums sm:text-2xl ${
                  r.accent ?? "text-foreground"
                }`}
              >
                {r.value}
              </dd>
            </div>
          ))}
        </dl>
      </header>

      <LookupsManagementClient
        initialLeaveTypes={leaves}
        initialCurrencies={serializedCurrencies}
        countries={countries}
        initialShifts={shifts}
        initialLocations={locations}
        initialCategories={categories}
      />
    </div>
  );
}
