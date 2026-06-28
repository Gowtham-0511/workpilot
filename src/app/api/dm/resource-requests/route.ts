import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { createDMResourceRequest } from "@/actions/dm";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const isDMOrAdmin = user.userRoles.some(
    ur => ur.role.name.toLowerCase() === "delivery manager" || ur.role.name.toLowerCase() === "admin"
  );
  if (!isDMOrAdmin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const body = await request.json();
    const res = await createDMResourceRequest({
      ...body,
      requestedById: user.id,
    });

    if (!res.success) {
      return NextResponse.json({ error: res.error }, { status: 500 });
    }

    return NextResponse.json(res.data);
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
}
