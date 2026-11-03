import { prisma } from "@/lib/prisma";

/**
 * Helper to fetch a single system configuration setting by key.
 */
export async function getSystemSetting(
  key: string,
  defaultValue: string | null = null
): Promise<string | null> {
  try {
    const setting = await prisma.systemSetting.findUnique({
      where: { key },
      select: { value: true, isActive: true },
    });
    if (setting && setting.isActive && setting.value.trim() !== "") {
      return setting.value.trim();
    }
    return defaultValue;
  } catch (error) {
    console.error(`Error fetching system setting for key "${key}":`, error);
    return defaultValue;
  }
}

/**
 * Get the application-wide Timesheet Start Date (Go-Live / Cutover Date).
 * Returns null if not configured, or a Date object representing the start of that day.
 */
export async function getTimesheetStartDate(): Promise<Date | null> {
  try {
    const val = await getSystemSetting("TIMESHEET_START_DATE");
    if (!val) return null;

    const parsed = new Date(val);
    if (isNaN(parsed.getTime())) return null;

    // Normalize to start of day in UTC / local
    parsed.setHours(0, 0, 0, 0);
    return parsed;
  } catch (error) {
    console.error("Error parsing TIMESHEET_START_DATE:", error);
    return null;
  }
}

/**
 * Formats a Date object to YYYY-MM-DD string.
 */
export function formatLocalDateString(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}
