import {
  ClientValidation,
  type EnrichedClient,
  type ClientPortfolioMetrics,
} from "./rules";
import {
  saveClientRecord,
  findClientsWithFullRelations,
  findActiveCountries,
} from "./repository";

export function saveClient(input: unknown, userId: string) {
  const value = ClientValidation.parse(input);
  const active = value.contacts.filter((contact) => contact.isActive);
  if (active.filter((contact) => contact.isPrimary).length > 1) {
    throw new Error("Only one primary contact can be selected.");
  }
  if (active.length && !active.some((contact) => contact.isPrimary)) {
    active[0].isPrimary = true;
  }
  return saveClientRecord(value, userId);
}

export function computeClientPortfolioMetrics(
  clients: EnrichedClient[]
): ClientPortfolioMetrics {
  const totalClients = clients.length;
  const activeClients = clients.filter((c) => c.isActive).length;
  const inactiveClients = totalClients - activeClients;

  const billingModelBreakdown = {
    timeAndMaterial: clients.filter((c) => c.billingModel === "TIME_AND_MATERIAL").length,
    fixedPrice: clients.filter((c) => c.billingModel === "FIXED_PRICE").length,
    internal: clients.filter((c) => c.billingModel === "INTERNAL").length,
  };

  const totalLinkedProjects = clients.reduce(
    (acc, c) => acc + (c._count?.projects ?? c.projects.length),
    0
  );
  const clientsWithActiveProjects = clients.filter(
    (c) => c.projects.length > 0
  ).length;

  const countryCount = new Set(clients.map((c) => c.countryId)).size;
  const currencyCount = new Set(clients.map((c) => c.currency)).size;
  const primaryContactCoverageCount = clients.filter((c) =>
    c.contacts.some((ct) => ct.isPrimary && ct.isActive)
  ).length;

  return {
    totalClients,
    activeClients,
    inactiveClients,
    billingModelBreakdown,
    totalLinkedProjects,
    clientsWithActiveProjects,
    countryCount,
    currencyCount,
    primaryContactCoverageCount,
  };
}

export async function loadClientsWorkspaceData() {
  const [rawClients, countries] = await Promise.all([
    findClientsWithFullRelations(),
    findActiveCountries(),
  ]);

  const serializedClients: EnrichedClient[] = rawClients.map((client) => ({
    id: client.id,
    clientCode: client.clientCode,
    name: client.name,
    legalName: client.legalName,
    countryId: client.countryId,
    currency: client.currency,
    billingModel: client.billingModel,
    isActive: client.isActive,
    customFields: client.customFields,
    createdAt: client.createdAt.toISOString(),
    updatedAt: client.updatedAt.toISOString(),
    country: {
      id: client.country.id,
      code: client.country.code,
      name: client.country.name,
      currency: client.country.currency,
    },
    contacts: client.contacts.map((c) => ({
      id: c.id,
      name: c.name,
      designation: c.designation,
      email: c.email,
      phone: c.phone,
      isPrimary: c.isPrimary,
      isActive: c.isActive,
      createdAt: c.createdAt.toISOString(),
      updatedAt: c.updatedAt.toISOString(),
    })),
    projects: client.projects.map((p) => ({
      id: p.id,
      name: p.name,
      projectCode: p.projectCode,
      status: p.status,
      isActive: p.isActive,
    })),
    _count: {
      projects: client._count.projects,
      contacts: client._count.contacts,
      invoices: client._count.invoices,
    },
  }));

  const metrics = computeClientPortfolioMetrics(serializedClients);

  return {
    clients: serializedClients,
    countries,
    metrics,
  };
}
