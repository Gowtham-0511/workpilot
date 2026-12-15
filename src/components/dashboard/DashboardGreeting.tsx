"use client";

import { useEffect, useState } from "react";
import {
  formatLocalDateBadge,
  getGreeting,
  getLocalIsoWeek,
} from "@/lib/greeting";

interface DashboardGreetingProps {
  name: string;
  subtitle?: string;
  contextLabel?: string;
  weekClassName?: string;
}

const REFRESH_INTERVAL_MS = 30_000;

export function DashboardGreeting({
  name,
  subtitle,
  contextLabel,
  weekClassName = "text-primary",
}: DashboardGreetingProps) {
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    const syncClock = () => {
      setNow(new Date());
    };

    syncClock();
    const intervalId = window.setInterval(syncClock, REFRESH_INTERVAL_MS);

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        syncClock();
      }
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, []);

  const greetingText = now ? `${getGreeting(now)}, ${name}.` : `Welcome, ${name}.`;
  const dateLine = now ? formatLocalDateBadge(now) : null;
  const weekNumber = now ? getLocalIsoWeek(now) : null;

  return (
    <div>
      <p className="flex items-center gap-2 font-clock text-[0.62rem] font-medium uppercase tracking-[0.2em] text-muted-foreground">
        <span className="wp-live-dot size-1.5 rounded-full bg-primary shadow-[0_0_8px_1px] shadow-primary/60" />
        {dateLine ? (
          <>
            <span>{dateLine}</span>
            <span className="opacity-40">·</span>
            <span className={weekClassName}>Week {weekNumber}</span>
          </>
        ) : (
          <span>WorkPilot</span>
        )}
        {contextLabel ? (
          <>
            <span className="opacity-40">·</span>
            <span>{contextLabel}</span>
          </>
        ) : null}
      </p>
      <h1
        suppressHydrationWarning
        className="mt-2 font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl"
      >
        {greetingText}
      </h1>
      {subtitle ? (
        <p className="mt-1.5 text-sm text-muted-foreground">{subtitle}</p>
      ) : null}
    </div>
  );
}
