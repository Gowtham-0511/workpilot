import { prisma } from "../prisma";
import { Prisma } from "../../generated/prisma";
import type { ProjectRoleInput } from "./rules";

export function readProjectRoles() {
  return prisma.projectRole.findMany({
    orderBy: [{ isActive: "desc" }, { name: "asc" }],
    select: {
      id: true,
      name: true,
      description: true,
      isActive: true,
      createdAt: true,
      updatedAt: true,
      _count: {
        select: {
          members: true,
          billingRates: true,
        },
      },
    },
  });
}

export async function saveProjectRoleRecord(value: ProjectRoleInput, actorId: string) {
  try {
    return await prisma.$transaction(
      async (tx) => {
        const duplicate = await tx.projectRole.findFirst({
          where: {
            name: { equals: value.name, mode: "insensitive" },
            ...(value.id ? { id: { not: value.id } } : {}),
          },
          select: { id: true },
        });
        if (duplicate) {
          throw new Error("A project role with this name already exists.");
        }
        const old = value.id
          ? await tx.projectRole.findUniqueOrThrow({ where: { id: value.id } })
          : null;
        const data = {
          name: value.name,
          description: value.description || null,
          isActive: value.isActive,
        };
        const role = value.id
          ? await tx.projectRole.update({ where: { id: value.id }, data })
          : await tx.projectRole.create({ data });
        await tx.auditLog.create({
          data: {
            userId: actorId,
            entity: "ProjectRole",
            entityId: role.id,
            action: old ? "UPDATE" : "CREATE",
            oldValue: old
              ? { name: old.name, description: old.description, isActive: old.isActive }
              : undefined,
            newValue: data,
          },
        });
        return role;
      },
      { isolationLevel: "Serializable" }
    );
  } catch (error: unknown) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      throw new Error("A project role with this name already exists.");
    }
    throw error;
  }
}
