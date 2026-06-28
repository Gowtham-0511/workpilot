import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getPendingApprovals, submitBulkApprovals, delegateApprovals } from "@/actions/approvals";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const res = await getPendingApprovals(user.id);
  if (!res.success) {
    return NextResponse.json({ error: res.error }, { status: 500 });
  }

  return NextResponse.json(res.data);
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { actionType, items, delegatorId, delegateeId, fromDate, toDate } = body;

    // Handle Delegation Post
    if (actionType === "DELEGATE") {
      const res = await delegateApprovals(user.id, delegateeId, fromDate, toDate);
      if (!res.success) {
        return NextResponse.json({ error: res.error }, { status: 500 });
      }
      return NextResponse.json({ success: true, data: res.data });
    }

    // Handle Bulk Action
    if (actionType === "BULK") {
      const { action } = body; // APPROVE or REJECT
      const res = await submitBulkApprovals(items, action, user.id);
      if (!res.success) {
        return NextResponse.json({ error: res.error }, { status: 500 });
      }
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ error: "Invalid Action Type" }, { status: 400 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
}
