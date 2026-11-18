import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getPendingApprovals } from "@/actions/dm";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }



  const url = new URL(request.url);
  const projectId = url.searchParams.get("projectId") || undefined;
  const employeeId = url.searchParams.get("employeeId") || undefined;

  const res = await getPendingApprovals(user.id, projectId, employeeId);
  if (!res.success) {
    return NextResponse.json({ error: res.error }, { status: 500 });
  }

  return NextResponse.json(res.data);
}
