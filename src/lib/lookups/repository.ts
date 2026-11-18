import { prisma } from "../prisma";

export async function findLeaveTypes() {
  return prisma.leaveType.findMany({
    include: {
      country: {
        select: { id: true, code: true, name: true },
      },
    },
    orderBy: [{ country: { name: "asc" } }, { code: "asc" }],
  });
}

export async function findCurrencies() {
  return prisma.currency.findMany({
    orderBy: [{ isActive: "desc" }, { code: "asc" }],
  });
}

export async function findActiveCountries() {
  return prisma.country.findMany({
    where: { isActive: true },
    select: { id: true, code: true, name: true },
    orderBy: { name: "asc" },
  });
}

export async function findShiftOptions() {
  return prisma.shiftOption.findMany({
    orderBy: [{ isActive: "desc" }, { code: "asc" }],
  });
}

export async function findLocationOptions() {
  return prisma.locationOption.findMany({
    orderBy: [{ isActive: "desc" }, { code: "asc" }],
  });
}

export async function findCategoryOptions() {
  return prisma.categoryOption.findMany({
    orderBy: [{ isActive: "desc" }, { code: "asc" }],
  });
}

