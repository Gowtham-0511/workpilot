import { z } from "zod";

const regionNames = new Intl.DisplayNames(["en"], { type: "region" });
const currencyCodes = new Set(Intl.supportedValuesOf("currency"));

/** True for an assigned ISO 3166-1 alpha-2 country code such as IN, US or SG. */
export function isIsoCountryCode(code: string): boolean {
  if (!/^[A-Z]{2}$/.test(code)) return false;
  const name = regionNames.of(code);
  return !!name && name !== code;
}

/** True for an ISO 4217 currency code such as INR, USD or CAD. */
export function isIsoCurrencyCode(code: string): boolean {
  return /^[A-Z]{3}$/.test(code) && currencyCodes.has(code);
}

/** ICU still lists some zones under retired names; show the current IANA names instead. */
const currentZoneNames: Record<string, string> = {
  "Asia/Calcutta": "Asia/Kolkata",
  "Asia/Katmandu": "Asia/Kathmandu",
  "Asia/Rangoon": "Asia/Yangon",
  "Asia/Saigon": "Asia/Ho_Chi_Minh",
  "Europe/Kiev": "Europe/Kyiv",
  "Atlantic/Faeroe": "Atlantic/Faroe",
  "America/Godthab": "America/Nuuk",
};

/** IANA time zones (e.g. Asia/Kolkata), plus UTC, for the System Timezone dropdown. */
export function supportedTimeZones(): string[] {
  const zones = Intl.supportedValuesOf("timeZone").map((zone) => currentZoneNames[zone] ?? zone);
  return [...new Set(["UTC", ...zones])].sort((a, b) => (a === "UTC" ? -1 : b === "UTC" ? 1 : a.localeCompare(b)));
}

/** True for any zone name the runtime understands, including older aliases already saved. */
export function isSupportedTimeZone(zone: string): boolean {
  if (!zone.includes("/") && zone !== "UTC") return false;
  try {
    new Intl.DateTimeFormat("en", { timeZone: zone });
    return true;
  } catch {
    return false;
  }
}

/** Keeps only letters and upper-cases them, so digits and symbols can't be typed into a code field. */
export function lettersOnly(value: string, maxLength: number): string {
  return value.replace(/[^a-zA-Z]/g, "").toUpperCase().slice(0, maxLength);
}

/** Weekly hours are always working days × hours per day (DF_0028). */
export function weeklyHoursFor(workingDays: number, workingHoursPerDay: number): number {
  return Math.round(workingDays * workingHoursPerDay * 100) / 100;
}

const weekDays = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"] as const;

export const countryPolicySchema = z
  .object({
    code: z.string().trim().toUpperCase().refine(isIsoCountryCode, "Enter a valid 2-letter ISO country code, e.g. IN, US or SG"),
    name: z.string().trim().min(2, "Country name must be at least 2 characters").regex(/\p{L}/u, "Country name must contain letters"),
    currency: z.string().trim().toUpperCase().refine(isIsoCurrencyCode, "Enter a valid 3-letter ISO currency code, e.g. INR, USD or CAD"),
    timezone: z.string().trim().refine(isSupportedTimeZone, "Choose a time zone from the list"),
    dateFormat: z.string().trim().min(1, "Date format is required"),
    timeFormat: z.string().trim().min(1, "Time format is required"),
    isActive: z.boolean(),
    workingDays: z.number().int("Working days must be a whole number").min(1, "Working days must be between 1 and 7").max(7, "Working days must be between 1 and 7"),
    workingHoursPerDay: z.number().gt(0, "Hours per day must be more than 0").max(24, "Hours per day cannot exceed 24"),
    weekStart: z.enum(weekDays),
    allowOvertime: z.boolean(),
    weekendDays: z.string(),
  })
  .transform((value) => ({ ...value, weeklyHours: weeklyHoursFor(value.workingDays, value.workingHoursPerDay) }));

export type CountryPolicyInput = z.input<typeof countryPolicySchema>;

export const holidaySchema = z.object({
  countryId: z.string().min(1, "Country is required"),
  holidayName: z
    .string()
    .trim()
    .min(2, "Holiday name must be at least 2 characters")
    .regex(/\p{L}/u, "Holiday name must contain letters"),
  holidayDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a holiday date").refine((value) => !Number.isNaN(Date.parse(value)), "Choose a valid date"),
  isOptional: z.boolean(),
});
