import {
  findLeaveTypes,
  findCurrencies,
  findActiveCountries,
  findShiftOptions,
  findLocationOptions,
  findCategoryOptions,
} from "./repository";
import { loadProjectRoles } from "@/lib/project-roles/service";
import type { EnrichedProjectRole } from "@/lib/project-roles/rules";
import { loadBillingModels } from "@/lib/billing-models/service";
import type { EnrichedBillingModel } from "@/lib/billing-models/rules";
import type {
  EnrichedLeaveType,
  EnrichedCurrency,
  EnrichedCountryOption,
  EnrichedShiftOption,
  EnrichedLocationOption,
  EnrichedCategoryOption,
  LookupTelemetryMetrics,
} from "./rules";

export async function loadLookupsWorkspaceData(): Promise<{
  leaveTypes: EnrichedLeaveType[];
  currencies: EnrichedCurrency[];
  countries: EnrichedCountryOption[];
  shifts: EnrichedShiftOption[];
  locations: EnrichedLocationOption[];
  categories: EnrichedCategoryOption[];
  projectRoles: EnrichedProjectRole[];
  billingModels: EnrichedBillingModel[];
  metrics: LookupTelemetryMetrics;
}> {
  const [
    rawLeaves,
    rawCurrencies,
    countries,
    rawShifts,
    rawLocations,
    rawCategories,
    rawProjectRoles,
    billingModels,
  ] = await Promise.all([
    findLeaveTypes(),
    findCurrencies(),
    findActiveCountries(),
    findShiftOptions(),
    findLocationOptions(),
    findCategoryOptions(),
    loadProjectRoles(),
    loadBillingModels(),
  ]);

  const leaveTypes: EnrichedLeaveType[] = rawLeaves.map((l) => ({
    id: l.id,
    code: l.code,
    name: l.name,
    description: l.description,
    countryId: l.countryId,
    country: {
      id: l.country.id,
      code: l.country.code,
      name: l.country.name,
    },
    isPaid: l.isPaid,
    isActive: l.isActive,
    createdAt: l.createdAt.toISOString(),
    updatedAt: l.updatedAt.toISOString(),
  }));

  const currencies: EnrichedCurrency[] = rawCurrencies.map((c) => ({
    id: c.id,
    code: c.code,
    name: c.name,
    symbol: c.symbol,
    exchangeRate: Number(c.exchangeRate),
    isActive: c.isActive,
    createdAt: c.createdAt.toISOString(),
    updatedAt: c.updatedAt.toISOString(),
  }));

  const shifts: EnrichedShiftOption[] = rawShifts.map((s) => ({
    id: s.id,
    code: s.code,
    name: s.name,
    isActive: s.isActive,
    createdAt: s.createdAt.toISOString(),
    updatedAt: s.updatedAt.toISOString(),
  }));

  const locations: EnrichedLocationOption[] = rawLocations.map((loc) => ({
    id: loc.id,
    code: loc.code,
    name: loc.name,
    isActive: loc.isActive,
    createdAt: loc.createdAt.toISOString(),
    updatedAt: loc.updatedAt.toISOString(),
  }));

  const categories: EnrichedCategoryOption[] = rawCategories.map((cat) => ({
    id: cat.id,
    code: cat.code,
    name: cat.name,
    isActive: cat.isActive,
    createdAt: cat.createdAt.toISOString(),
    updatedAt: cat.updatedAt.toISOString(),
  }));

  const projectRoles: EnrichedProjectRole[] = rawProjectRoles.map((pr) => ({
    id: pr.id,
    name: pr.name,
    description: pr.description,
    isActive: pr.isActive,
    createdAt: pr.createdAt ? pr.createdAt.toISOString() : undefined,
    updatedAt: pr.updatedAt ? pr.updatedAt.toISOString() : undefined,
    _count: pr._count,
  }));

  // Metric Computations
  const activeLeaves = leaveTypes.filter((l) => l.isActive).length;
  const activeCurrencies = currencies.filter((c) => c.isActive).length;
  const activeShifts = shifts.filter((s) => s.isActive).length;
  const activeLocations = locations.filter((loc) => loc.isActive).length;
  const activeCategories = categories.filter((cat) => cat.isActive).length;
  const activeProjectRoles = projectRoles.filter((pr) => pr.isActive).length;

  const totalLookupsCount =
    leaveTypes.length +
    currencies.length +
    shifts.length +
    locations.length +
    categories.length +
    projectRoles.length;

  const activeLookupsCount =
    activeLeaves +
    activeCurrencies +
    activeShifts +
    activeLocations +
    activeCategories +
    activeProjectRoles;

  const inactiveLookupsCount = totalLookupsCount - activeLookupsCount;
  const activeRatePercent =
    totalLookupsCount > 0
      ? Math.round((activeLookupsCount / totalLookupsCount) * 100)
      : 0;

  const metrics: LookupTelemetryMetrics = {
    totalLookupsCount,
    activeLookupsCount,
    inactiveLookupsCount,
    activeRatePercent,
    leaveTypesCount: leaveTypes.length,
    activeLeaveTypesCount: activeLeaves,
    currenciesCount: currencies.length,
    activeCurrenciesCount: activeCurrencies,
    shiftsCount: shifts.length,
    activeShiftsCount: activeShifts,
    locationsCount: locations.length,
    activeLocationsCount: activeLocations,
    categoriesCount: categories.length,
    activeCategoriesCount: activeCategories,
    projectRolesCount: projectRoles.length,
    activeProjectRolesCount: activeProjectRoles,
  };

  return {
    leaveTypes,
    currencies,
    countries,
    shifts,
    locations,
    categories,
    projectRoles,
    billingModels,
    metrics,
  };
}

