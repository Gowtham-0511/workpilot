import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

export async function getCurrentUser() {
  const session = await auth();
  if (!session?.user?.id) return null;

  try {
    return await prisma.user.findUnique({
      where: { id: session.user.id },
      include: {
        department: true,
        designation: true,
        userRoles: {
          include: {
            role: true,
          },
        },
      },
    });
  } catch {
    return null;
  }
}
