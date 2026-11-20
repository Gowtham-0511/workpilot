import type { Prisma } from "../../generated/prisma";
import {
  readBillingModelOption,
  readBillingModelOptions,
  readBillingModels,
  saveBillingModelRecord,
} from "./repository";
import {
  assertBillingModelAssignable,
  billingModelSchema,
  type BillingModelOption,
  type EnrichedBillingModel,
} from "./rules";

export async function loadBillingModels(): Promise<EnrichedBillingModel[]> {
  const models = await readBillingModels();
  return models.map((model) => ({
    id: model.id,
    code: model.code,
    name: model.name,
    description: model.description,
    behavior: model.behavior,
    sortOrder: model.sortOrder,
    isActive: model.isActive,
    createdAt: model.createdAt.toISOString(),
    updatedAt: model.updatedAt.toISOString(),
    clientCount: model._count.clients,
    projectCount: model._count.projects,
  }));
}

/** All billing models (active and inactive) for labels, filters and form selects. */
export function loadBillingModelOptions(): Promise<BillingModelOption[]> {
  return readBillingModelOptions();
}

export function saveBillingModel(input: unknown, actorId: string) {
  return saveBillingModelRecord(billingModelSchema.parse(input), actorId);
}

/** Server-side guard used by client and project saves. Never trust the form's option list. */
export async function ensureBillingModelAssignable(
  billingModelId: string,
  currentBillingModelId: string | null,
  client?: Prisma.TransactionClient
): Promise<void> {
  const model = await readBillingModelOption(billingModelId, client);
  assertBillingModelAssignable(model, currentBillingModelId);
}
