import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getDMProjectDetails } from "@/actions/dm";

interface RouteParams {
  params: Promise<{
    id: string;
  }>;
}

export async function GET(request: Request, { params }: RouteParams) {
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

  const { id } = await params;
  const res = await getDMProjectDetails(id, user.id);
  if (!res.success) {
    return NextResponse.json({ error: res.error }, { status: 500 });
  }

  return NextResponse.json(res.data);
}
