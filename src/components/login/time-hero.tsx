"use client";

import { cn } from "@/lib/utils";
import { useNow } from "@/hooks/use-now";

const pad = (n: number) => String(n).padStart(2, "0");

// Mon-first week; values map to Date.getDay() (0 = Sun).
const WEEK = [
  { code: "MON", day: 1 },
  { code: "TUE", day: 2 },
  { code: "WED", day: 3 },
  { code: "THU", day: 4 },
  { code: "FRI", day: 5 },
  { code: "SAT", day: 6 },
  { code: "SUN", day: 0 },
] as const;

function WeekRail({ today }: { today: number | null }) {
  return (
    <ol className="relative flex shrink-0 flex-col gap-2.5 border-l border-border pl-4 font-clock text-[0.7rem] tracking-[0.18em]">
      {WEEK.map(({ code, day }, i) => {
        const isToday = today === day;
        const isWeekend = day === 0 || day === 6;
        return (
          <li
            key={code}
            className="wp-rise relative flex items-center"
            style={{ animationDelay: `${120 + i * 55}ms` }}
          >
            {isToday && (
              <span className="wp-live-dot absolute -left-[1.32rem] size-1.5 rounded-full bg-primary shadow-[0_0_10px_2px] shadow-primary/60" />
            )}
            <span
              className={cn(
                "transition-colors",
                isToday
                  ? "font-semibold text-primary"
                  : isWeekend
                    ? "text-muted-foreground/45"
                    : "text-muted-foreground"
              )}
            >
              {code}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

export function TimeHero() {
  const date = useNow();

  const ready = date !== null;
  const hh = ready ? pad(date.getHours()) : "--";
  const mm = ready ? pad(date.getMinutes()) : "--";
  const ss = ready ? pad(date.getSeconds()) : "--";

  const weekday = ready
    ? date.toLocaleDateString(undefined, { weekday: "long" })
    : "";
  const longDate = ready
    ? date.toLocaleDateString(undefined, {
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : "";

  const zone = ready
    ? (Intl.DateTimeFormat().resolvedOptions().timeZone || "")
        .split("/")
        .pop()
        ?.replace(/_/g, " ")
    : "";

  return (
    <div className="flex items-stretch gap-6">
      <WeekRail today={ready ? date.getDay() : null} />

      <div>
        {/* live indicator + local zone */}
        <div
          className="wp-rise flex items-center gap-2 font-clock text-[0.72rem] uppercase tracking-[0.22em] text-muted-foreground"
          style={{ animationDelay: "60ms" }}
        >
          <span className="wp-live-dot size-1.5 rounded-full bg-primary shadow-[0_0_10px_2px] shadow-primary/60" />
          Live
          {zone ? <span className="opacity-60">· {zone}</span> : null}
        </div>

        {/* the clock — the signature */}
        <div
          className="wp-rise mt-2 flex items-baseline font-clock font-medium tabular-nums leading-none text-foreground [text-shadow:0_0_44px_color-mix(in_oklch,var(--primary),transparent_60%)]"
          style={{ animationDelay: "120ms" }}
          aria-label={ready ? `Local time ${hh}:${mm}` : "Loading local time"}
        >
          <span className="text-5xl sm:text-6xl xl:text-7xl">{hh}</span>
          <span className="px-1 text-4xl text-primary sm:text-5xl xl:text-6xl">
            :
          </span>
          <span className="text-5xl sm:text-6xl xl:text-7xl">{mm}</span>
          <span className="ml-3 self-end pb-1.5 text-2xl text-muted-foreground/70 sm:text-3xl">
            {ss}
          </span>
        </div>

        {/* weekday + date */}
        <div
          className="wp-rise mt-3 font-clock text-sm tracking-[0.12em] text-muted-foreground"
          style={{ animationDelay: "200ms" }}
        >
          {ready ? (
            <>
              <span className="font-medium text-foreground">{weekday}</span>
              <span className="px-2 opacity-40">/</span>
              {longDate}
            </>
          ) : (
            <span className="opacity-50">———</span>
          )}
        </div>
      </div>
    </div>
  );
}

/* ---- secondary instrument: live clocks across the regions ---- */

const ZONES = [
  { region: "India", city: "Kolkata", tz: "Asia/Kolkata" },
  { region: "United States", city: "New York", tz: "America/New_York" },
  { region: "Canada", city: "Toronto", tz: "America/Toronto" },
  { region: "Singapore", city: "Singapore", tz: "Asia/Singapore" },
  { region: "UAE", city: "Dubai", tz: "Asia/Dubai" },
] as const;

function zoneReadout(date: Date, tz: string): { time: string; active: boolean } {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: tz,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    weekday: "short",
  }).formatToParts(date);

  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? "";

  const hour = Number(get("hour"));
  const weekday = get("weekday");
  const isWeekday = weekday !== "Sat" && weekday !== "Sun";
  const active = isWeekday && hour >= 9 && hour < 18;

  return { time: `${get("hour")}:${get("minute")}`, active };
}

export function WorldClocks() {
  const date = useNow();
  const ready = date !== null;

  return (
    <div className="w-full max-w-[15rem]">
      <p
        className="wp-rise font-clock text-[0.68rem] uppercase tracking-[0.26em] text-muted-foreground"
        style={{ animationDelay: "260ms" }}
      >
        Across your regions
      </p>

      <ul className="mt-5">
        {ZONES.map(({ region, city, tz }, i) => {
          const { time, active } = ready
            ? zoneReadout(date, tz)
            : { time: "--:--", active: false };
          return (
            <li
              key={region}
              className="wp-rise flex items-center justify-between gap-6 border-b border-border/60 py-3 last:border-0"
              style={{ animationDelay: `${300 + i * 60}ms` }}
            >
              <div className="flex items-center gap-2.5">
                <span
                  className={cn(
                    "size-1.5 rounded-full transition-colors",
                    active
                      ? "wp-live-dot bg-primary shadow-[0_0_8px_1px] shadow-primary/60"
                      : "bg-muted-foreground/30"
                  )}
                  title={active ? "Working hours" : "Outside working hours"}
                />
                <div className="leading-tight">
                  <div className="text-[0.82rem] font-medium text-foreground">
                    {region}
                  </div>
                  <div className="font-clock text-[0.62rem] uppercase tracking-[0.16em] text-muted-foreground">
                    {city}
                  </div>
                </div>
              </div>
              <span className="font-clock text-base tabular-nums text-foreground/85">
                {time}
              </span>
            </li>
          );
        })}
      </ul>

      <p
        className="wp-rise mt-4 flex items-center gap-2 font-clock text-[0.6rem] uppercase tracking-[0.16em] text-muted-foreground/70"
        style={{ animationDelay: "620ms" }}
      >
        <span className="size-1.5 rounded-full bg-primary" />
        In working hours
      </p>
    </div>
  );
}
