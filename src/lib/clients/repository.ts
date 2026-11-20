import { Prisma } from "../../generated/prisma";
import { prisma } from "../prisma";
import type { ClientInput } from "./rules";

export async function findClientsWithFullRelations() {
  return prisma.client.findMany({
    include: {
      country: true,
      billingModel: {
        select: { id: true, code: true, name: true, behavior: true, isActive: true },
      },
      contacts: {
        orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }],
      },
      projects: {
        where: { isActive: true },
        select: {
          id: true,
          name: true,
          projectCode: true,
          status: true,
          isActive: true,
        },
        orderBy: { name: "asc" },
      },
      _count: {
        select: {
          projects: true,
          contacts: true,
          invoices: true,
        },
      },
    },
    orderBy: {
      name: "asc",
    },
  });
}

export async function findActiveCountries() {
  return prisma.country.findMany({
    where: { isActive: true },
    orderBy: { name: "asc" },
  });
}

export async function saveClientRecord(value: ClientInput, userId: string) {
  try {
    return await prisma.$transaction(async (tx) => {
      const old = value.id ? await tx.client.findUniqueOrThrow({ where: { id: value.id }, include: { contacts: true } }) : null;
      if (old && old.clientCode !== value.clientCode) {
        throw new Error("Client code cannot be changed after registration.");
      }
      const contactIds = value.contacts.flatMap((contact) => contact.id ? [contact.id] : []);
      if (new Set(contactIds).size !== contactIds.length || contactIds.some((id) => !old?.contacts.some((contact) => contact.id === id))) {
        throw new Error("A contact does not belong to this client. Refresh and try again.");
      }
      const { id, contacts, ...data } = value;
      const client = id
        ? await tx.client.update({ where: { id }, data })
        : await tx.client.create({ data });
      await tx.clientContact.deleteMany({ where: { clientId: client.id, id: { notIn: contactIds } } });
      for (const { id: contactId, ...contact } of contacts) {
        if (contactId) {
          await tx.clientContact.update({ where: { id: contactId, clientId: client.id }, data: contact });
        } else {
          await tx.clientContact.create({ data: { ...contact, clientId: client.id } });
        }
      }
      await tx.auditLog.create({ data: {
        userId, entity: "Client", entityId: client.id, action: old ? "UPDATE" : "CREATE",
        oldValue: old ? { customFields: old.customFields } : undefined,
        newValue: { clientCode: client.clientCode, customFields: client.customFields },
      } });
      return client;
    });
  } catch (error: unknown) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new Error(`Client code '${value.clientCode}' already exists.`);
    }
    throw error;
  }
}
