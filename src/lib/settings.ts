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
 * Fetches several system settings in one query. Each key falls back to its
 * default when the setting is missing, inactive or blank.
 */
export async function getSystemSettings<Key extends string>(
  defaults: Record<Key, string | null>
): Promise<Record<Key, string | null>> {
  const keys = Object.keys(defaults) as Key[];
  const resolved = { ...defaults };
  try {
    const settings = await prisma.systemSetting.findMany({
      where: { key: { in: keys } },
      select: { key: true, value: true, isActive: true },
    });
    for (const setting of settings) {
      if (setting.isActive && setting.value.trim() !== "") {
        resolved[setting.key as Key] = setting.value.trim();
      }
    }
  } catch (error) {
    console.error(`Error fetching system settings ${keys.join(", ")}:`, error);
  }
  return resolved;
}

/** Parses a TIMESHEET_START_DATE value to the start of that UTC day, or null. */
export function parseTimesheetStartDate(value: string | null): Date | null {
  if (!value) return null;
  const parsed = new Date(value);
  if (isNaN(parsed.getTime())) return null;
  // Normalize to start of the UTC day, matching timesheet date keys
  parsed.setUTCHours(0, 0, 0, 0);
  return parsed;
}

/**
 * Get the application-wide Timesheet Start Date (Go-Live / Cutover Date).
 * Returns null if not configured, or a Date object representing the start of that day.
 */
export async function getTimesheetStartDate(): Promise<Date | null> {
  return parseTimesheetStartDate(await getSystemSetting("TIMESHEET_START_DATE"));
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
