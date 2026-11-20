import { z } from "zod";
import { customFieldsSchema } from "./custom-fields";
import {
  billingModelIdSchema,
  type BillingModelBreakdownItem,
  type BillingModelOption,
} from "../billing-models/rules";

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
