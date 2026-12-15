export type GreetingText = "Good Morning" | "Good Afternoon" | "Good Evening";

/**
 * Returns the time-of-day greeting for a local hour in 0..23:
 * - 5:00 AM - 11:59 AM -> "Good Morning"
 * - 12:00 PM - 4:59 PM -> "Good Afternoon"
 * - 5:00 PM - 4:59 AM -> "Good Evening"
 */
export function getGreetingForHour(hour: number): GreetingText {
  if (!Number.isFinite(hour)) {
    return "Good Evening";
  }
  const normalizedHour = ((Math.floor(hour) % 24) + 24) % 24;
  if (normalizedHour >= 5 && normalizedHour < 12) {
    return "Good Morning";
  }
  if (normalizedHour >= 12 && normalizedHour < 17) {
    return "Good Afternoon";
  }
  return "Good Evening";
}

/**
 * Computes the greeting from the caller's local time.
 */
export function getGreeting(date: Date = new Date()): GreetingText {
  return getGreetingForHour(date.getHours());
}

/**
 * Formats the dashboard header local date badge (e.g. "MON, DEC 15, 2026").
 */
export function formatLocalDateBadge(date: Date = new Date()): string {
  return date
    .toLocaleDateString("en-US", {
      weekday: "short",
      day: "numeric",
      month: "short",
      year: "numeric",
    })
    .toUpperCase();
}

/**
 * Computes the ISO week number for the caller's local calendar date.
 */
export function getLocalIsoWeek(date: Date = new Date()): number {
  const utcDate = new Date(
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()),
  );
  const dayNum = utcDate.getUTCDay() || 7;
  utcDate.setUTCDate(utcDate.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(utcDate.getUTCFullYear(), 0, 1));
  return Math.ceil(
    ((utcDate.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7,
  );
}
