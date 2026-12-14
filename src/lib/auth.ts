import { unstable_rethrow } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

export async function getCurrentUser() {
  try {
    const session = await auth();
    if (!session?.user?.id) return null;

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
  } catch (error) {
    // Next.js signals "render this per request" by throwing; swallowing it prerenders pages signed out.
    unstable_rethrow(error);
    return null;
  }
}
