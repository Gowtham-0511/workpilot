import { Prisma } from "../../generated/prisma";
import { prisma } from "../prisma";
import { assertBillingModelChange, BillingModelRuleError, type BillingModelInput } from "./rules";

const billingModelOptionSelect = {
  id: true,
  code: true,
  name: true,
  behavior: true,
  isActive: true,
} satisfies Prisma.BillingModelSelect;

export function readBillingModels() {
  return prisma.billingModel.findMany({
    orderBy: [{ isActive: "desc" }, { sortOrder: "asc" }, { name: "asc" }],
    include: { _count: { select: { clients: true, projects: true } } },
  });
}

export function readBillingModelOptions() {
  return prisma.billingModel.findMany({
    select: billingModelOptionSelect,
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
  });
}

export function readBillingModelOption(
  id: string,
  client: Prisma.TransactionClient = prisma
) {
  return client.billingModel.findUnique({ where: { id }, select: billingModelOptionSelect });
}

export async function saveBillingModelRecord(value: BillingModelInput, actorId: string) {
  try {
    return await prisma.$transaction(
      async (tx) => {
        const old = value.id
          ? await tx.billingModel.findUniqueOrThrow({
              where: { id: value.id },
              include: { _count: { select: { clients: true, projects: true } } },
            })
          : null;
        const otherActiveCount = await tx.billingModel.count({
          where: { isActive: true, ...(value.id ? { id: { not: value.id } } : {}) },
        });
        assertBillingModelChange(
          old
            ? {
                code: old.code,
                behavior: old.behavior,
                isActive: old.isActive,
                usageCount: old._count.clients + old._count.projects,
              }
            : null,
          value,
          otherActiveCount
        );
        const data = {
          code: value.code,
          name: value.name,
          description: value.description || null,
          behavior: value.behavior,
          sortOrder: value.sortOrder,
          isActive: value.isActive,
        };
        const model = old
          ? await tx.billingModel.update({ where: { id: old.id }, data })
          : await tx.billingModel.create({ data });
        await tx.auditLog.create({
          data: {
            userId: actorId,
            entity: "BillingModel",
            entityId: model.id,
            action: old ? "UPDATE" : "CREATE",
            oldValue: old
              ? {
                  code: old.code,
                  name: old.name,
                  description: old.description,
                  behavior: old.behavior,
                  sortOrder: old.sortOrder,
                  isActive: old.isActive,
                }
              : undefined,
            newValue: data,
          },
        });
        return model;
      },
      { isolationLevel: "Serializable" }
    );
  } catch (error: unknown) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new BillingModelRuleError(`Billing model code '${value.code}' already exists.`);
    }
    throw error;
  }
}
