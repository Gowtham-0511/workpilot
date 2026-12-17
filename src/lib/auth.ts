import { cache } from "react";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

/**
 * Resolves the signed-in user from the session.
 *
 * Wrapped in React `cache()` so a single server render (layout + page + any
 * server actions/guards they call) performs the session decode and user lookup
 * once instead of once per caller. The cache is request-scoped, so it never
 * leaks a principal across requests.
 */
export const getCurrentUser = cache(async () => {
  const session = await auth();
  if (!session?.user?.id) return null;

  try {
    return await prisma.user.findUnique({
      where: { id: session.user.id, isActive: true, status: { notIn: ["INACTIVE", "TERMINATED"] } },
      include: {
        department: true,
        designation: true,
        userRoles: {
          where: { isActive: true, role: { isActive: true } },
          include: {
            role: true,
          },
        },
      },
    });
  } catch {
    return null;
  }
});
