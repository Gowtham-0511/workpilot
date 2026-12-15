import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { submitTimesheetApproval } from "@/actions/dm";
import { getApprovalErrorStatus } from "@/lib/approvals/routing";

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

  const { id } = await params;
  try {
    const body = await request.json();
    const { action, comments, entryId } = body;

    if (!action || !["APPROVE", "REJECT", "RETURN"].includes(action)) {
      return NextResponse.json({ error: "Invalid action. Must be APPROVE, REJECT, or RETURN." }, { status: 400 });
    }

    const res = await submitTimesheetApproval(id, user.id, action, comments, entryId);
    if (!res.success) {
      const status = res.statusCode ?? getApprovalErrorStatus(res.error, 400);
      return NextResponse.json({ error: res.error }, { status });
    }

    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to process approval";
    return NextResponse.json({ error: message }, { status: getApprovalErrorStatus(error, 400) });
  }
}
