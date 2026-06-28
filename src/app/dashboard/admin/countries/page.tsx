import React from "react";
import { prisma } from "../../../../lib/prisma";
import CountriesManagementClient from "../../../../components/CountriesManagementClient";

export default async function AdminCountriesPage() {
  // Query all countries with policies and holiday calendars
  const countries = await prisma.country.findMany({
    include: {
      policies: true,
      holidays: {
        orderBy: {
          holidayDate: "asc",
        },
      },
    },
    orderBy: {
      name: "asc",
    },
  });

  const serializedCountries = countries.map((country) => ({
    ...country,
    policies: country.policies.map((policy) => ({
      ...policy,
      workingHoursPerDay: Number(policy.workingHoursPerDay),
      weeklyHours: Number(policy.weeklyHours),
    })),
  }));

  // Geography readouts — the masthead signature for this page.
  const activeCountries = countries.filter((c) => c.isActive).length;
  const totalHolidays = countries.reduce(
    (sum, c) => sum + c.holidays.length,
    0
  );
  const currencyCount = new Set(countries.map((c) => c.currency)).size;

  const readouts = [
    { label: "Countries", value: countries.length },
    { label: "Active", value: activeCountries, accent: "text-success" },
    { label: "Holidays", value: totalHolidays },
    { label: "Currencies", value: currencyCount },
  ];

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <p className="font-clock text-[0.68rem] uppercase tracking-[0.24em] text-muted-foreground">
            Organization · Geography
          </p>
          <h1 className="mt-2 font-display text-2xl font-semibold tracking-tight sm:text-3xl">
            Countries &amp; Policies
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            Configure operating regions, working-hour limits, week start, and
            holiday calendars used for timesheet validation.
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

      <CountriesManagementClient countries={serializedCountries} />
    </div>
  );
}
