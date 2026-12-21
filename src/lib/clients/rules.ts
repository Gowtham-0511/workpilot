import { z } from "zod";
import { customFieldsSchema } from "./custom-fields";
import { formatPhone } from "./phone";
import {
  billingModelIdSchema,
  type BillingModelBreakdownItem,
  type BillingModelOption,
} from "../billing-models/rules";

const CURRENCY_CODES = new Set(Intl.supportedValuesOf("currency"));

/** Rules shared by the client form and the save action; returns the first problem found. */
export function clientSaveIssue(client: {
  currency: string;
  country: { code: string; name: string };
  contacts: readonly { name: string; email: string; phone?: string | null; isActive: boolean }[];
}): string | null {
  if (!CURRENCY_CODES.has(client.currency.trim().toUpperCase())) {
    return "Enter a valid 3-letter currency code, such as INR, USD or CAD.";
  }
  if (!client.contacts.some((contact) => contact.isActive)) {
    return "Add at least one active liaison contact.";
  }
  for (const { name, phone } of client.contacts) {
    if (!/\p{L}/u.test(name)) return `Contact name "${name.trim()}" must contain letters.`;
    if (phone?.trim() && !formatPhone(phone, client.country.code)) {
      return `Enter a valid phone number for ${name.trim()}. Use the format for ${client.country.name}, or start with + and the country code.`;
    }
  }
  const emails = client.contacts.map((contact) => contact.email.trim().toLowerCase());
  const duplicate = emails.find((email, index) => emails.indexOf(email) !== index);
  if (duplicate) return `${duplicate} is used by more than one contact. Each contact needs a different email address.`;
  // Phones are compared in their saved standard format, so "+91 98765 43210" and
  // "9876543210" count as the same number. Namesakes are allowed (DF_0012).
  const phones = client.contacts
    .map((contact) => (contact.phone?.trim() ? formatPhone(contact.phone, client.country.code) : null))
    .filter((phone): phone is string => !!phone);
  const duplicatePhone = phones.find((phone, index) => phones.indexOf(phone) !== index);
  return duplicatePhone ? `${duplicatePhone} is used by more than one contact. Each contact needs a different phone number.` : null;
}

export const ClientContactValidation = z.object({
  id: z.string().optional(),
  name: z.string().min(2, "Contact name must be at least 2 characters"),
  designation: z.string().optional().nullable(),
  email: z.string().email("Invalid contact email address"),
  phone: z.string().optional().nullable(),
  isPrimary: z.boolean(),
  isActive: z.boolean(),
});

export const ClientValidation = z.object({
  id: z.string().min(1).optional(),
  customFields: customFieldsSchema.optional(),
  contacts: z.array(ClientContactValidation),
  clientCode: z.string().min(2, "Client code must be at least 2 characters").toUpperCase(),
  name: z.string().min(2, "Client name must be at least 2 characters"),
  legalName: z.string().optional().nullable(),
  countryId: z.string().min(1, "Country is required"),
  currency: z.string().length(3, "Currency code must be exactly 3 characters").toUpperCase(),
  billingModelId: billingModelIdSchema,
  isActive: z.boolean(),
});

export type ClientInput = z.infer<typeof ClientValidation>;

/**
 * The client's own columns, shared by create and update so neither can miss a
 * field. Omitted custom fields stay as they are; an empty list clears them.
 */
export function clientRecordData(client: Omit<ClientInput, "id" | "contacts">) {
  return {
    clientCode: client.clientCode,
    name: client.name,
    legalName: client.legalName || null,
    countryId: client.countryId,
    currency: client.currency,
    billingModelId: client.billingModelId,
    isActive: client.isActive,
    customFields: client.customFields,
  };
}

export interface EnrichedClientProject {
  id: string;
  name: string;
  projectCode: string;
  status: string;
  isActive: boolean;
}

export interface EnrichedClientContact {
  id: string;
  name: string;
  designation: string | null;
  email: string;
  phone: string | null;
  isPrimary: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface EnrichedClientCountry {
  id: string;
  code: string;
  name: string;
  currency: string;
}

export interface EnrichedClient {
  id: string;
  clientCode: string;
  name: string;
  legalName: string | null;
  countryId: string;
  currency: string;
  billingModelId: string;
  billingModel: BillingModelOption;
  isActive: boolean;
  customFields: unknown;
  createdAt: string;
  updatedAt: string;
  country: EnrichedClientCountry;
  contacts: EnrichedClientContact[];
  projects: EnrichedClientProject[];
  _count: {
    projects: number;
    contacts: number;
    invoices: number;
  };
}

export interface ClientPortfolioMetrics {
  totalClients: number;
  activeClients: number;
  inactiveClients: number;
  billingModelBreakdown: BillingModelBreakdownItem[];
  totalLinkedProjects: number;
  clientsWithActiveProjects: number;
  countryCount: number;
  currencyCount: number;
  primaryContactCoverageCount: number;
}
