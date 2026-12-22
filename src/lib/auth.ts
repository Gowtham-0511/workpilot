import { cache } from "react";
import { unstable_rethrow } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

const LOOKUP_RETRY_DELAY_MS = 250;

async function readSessionUserId(): Promise<string | null> {
  try {
    const session = await auth();
    return session?.user?.id ?? null;
  } catch (error) {
    // Next.js signals "render this per request" by throwing; swallowing it prerenders pages signed out.
    unstable_rethrow(error);
    return null;
  }
}

function findActiveUser(id: string) {
  return prisma.user.findUnique({
    where: { id, isActive: true, status: { notIn: ["INACTIVE", "TERMINATED"] } },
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
}

/**
 * The signed-in user with roles, or null when nobody is signed in. Memoized per
 * server request with React cache(), so the layout, the page and every
 * requireActionAccess() call share one lookup.
 *
 * A failed database lookup is retried once and then thrown. It must not return
 * null: callers treat null as signed out and would end a valid session.
 */
export const getCurrentUser = cache(async function getCurrentUser() {
  const userId = await readSessionUserId();
  if (!userId) return null;

  try {
    return await findActiveUser(userId);
  } catch (error) {
    unstable_rethrow(error);
    console.error("Loading the signed-in user failed, retrying once:", error);
    await new Promise((resolve) => setTimeout(resolve, LOOKUP_RETRY_DELAY_MS));
    return findActiveUser(userId);
  }
});
