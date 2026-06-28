import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { submitTimesheetApproval } from "@/actions/dm";

interface RouteParams {
  params: Promise<{
    id: string;
  }>;
}

export async function POST(request: Request, { params }: RouteParams) {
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
  try {
    const body = await request.json();
    const { action, comments, entryId } = body;

    if (!action || !["APPROVE", "REJECT", "RETURN"].includes(action)) {
      return NextResponse.json({ error: "Invalid action. Must be APPROVE, REJECT, or RETURN." }, { status: 400 });
    }

    const res = await submitTimesheetApproval(id, user.id, action, comments, entryId);
    if (!res.success) {
      return NextResponse.json({ error: res.error }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
}
