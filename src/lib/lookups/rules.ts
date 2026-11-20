import { z } from "zod";

export const LOOKUP_TABS = [
  "leave",
  "currency",
  "shift",
  "location",
  "category",
  "projectRole",
  "billingModel",
] as const;

export type LookupTabKey = (typeof LOOKUP_TABS)[number];

/** Maps a `?section=` query value (singular or plural) to a lookup tab, defaulting to leave types. */
export function resolveLookupSection(section: string | undefined): LookupTabKey {
  const singular = section?.replace(/s$/, "");
  return LOOKUP_TABS.find((tab) => tab === singular || tab === section) ?? "leave";
}

export const leaveTypeFormSchema = z.object({
  id: z.string().optional(),
  code: z
    .string()
    .trim()
    .min(2, "Code must be at least 2 characters")
    .max(50)
    .toUpperCase(),
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(100),
  description: z.string().optional(),
  countryId: z.string().min(1, "Country is required"),
  isPaid: z.boolean(),
  isActive: z.boolean(),
});

export type LeaveTypeFormInput = z.infer<typeof leaveTypeFormSchema>;

export const currencyFormSchema = z.object({
  id: z.string().optional(),
  code: z
    .string()
    .trim()
    .min(2, "Currency code must be at least 2 characters")
    .max(5)
    .toUpperCase(),
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(100),
  symbol: z.string().trim().min(1, "Symbol is required").max(10),
  exchangeRate: z.number().gt(0, "Exchange rate must be greater than 0"),
  isActive: z.boolean(),
});

export type CurrencyFormInput = z.infer<typeof currencyFormSchema>;

export const genericOptionFormSchema = z.object({
  id: z.string().optional(),
  code: z
    .string()
    .trim()
    .min(2, "Code must be at least 2 characters")
    .max(50)
    .toUpperCase(),
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(100),
  isActive: z.boolean(),
});

export type GenericOptionFormInput = z.infer<typeof genericOptionFormSchema>;

export interface EnrichedCountryOption {
  id: string;
  code: string;
  name: string;
}

export interface EnrichedLeaveType {
  id: string;
  code: string;
  name: string;
  description: string | null;
  countryId: string;
  country: EnrichedCountryOption;
  isPaid: boolean;
  isActive: boolean;
  createdAt: string | Date;
  updatedAt: string | Date;
}

export interface EnrichedCurrency {
  id: string;
  code: string;
  name: string;
  symbol: string;
  exchangeRate: number;
  isActive: boolean;
  createdAt: string | Date;
  updatedAt: string | Date;
}

export interface EnrichedShiftOption {
  id: string;
  code: string;
  name: string;
  isActive: boolean;
  createdAt: string | Date;
  updatedAt: string | Date;
}

export interface EnrichedLocationOption {
  id: string;
  code: string;
  name: string;
  isActive: boolean;
  createdAt: string | Date;
  updatedAt: string | Date;
}

export interface EnrichedCategoryOption {
  id: string;
  code: string;
  name: string;
  isActive: boolean;
  createdAt: string | Date;
  updatedAt: string | Date;
}

export interface LookupTelemetryMetrics {
  totalLookupsCount: number;
  activeLookupsCount: number;
  inactiveLookupsCount: number;
  activeRatePercent: number;
  leaveTypesCount: number;
  activeLeaveTypesCount: number;
  currenciesCount: number;
  activeCurrenciesCount: number;
  shiftsCount: number;
  activeShiftsCount: number;
  locationsCount: number;
  activeLocationsCount: number;
  categoriesCount: number;
  activeCategoriesCount: number;
  projectRolesCount: number;
  activeProjectRolesCount: number;
}
