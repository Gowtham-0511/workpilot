import { NextResponse } from "next/server";
import {
  getFinanceTimesheets,
  submitFinanceTimesheetDecision,
  submitFinanceBulkTimesheetDecision,
} from "@/actions/finance-approvals";

import { getApprovalErrorStatus } from "@/lib/approvals/routing";

function statusFor(error: string): number {
  return getApprovalErrorStatus(error, 400);
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const filter = Object.fromEntries(searchParams.entries());
  const res = await getFinanceTimesheets(filter);
  if (!res.success) {
    return NextResponse.json({ error: res.error }, { status: statusFor(res.error) });
  }
  return NextResponse.json(res.data);
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { id, ids, action, comments } = body;
    const input = { action, comments };

    if (Array.isArray(ids)) {
      const res = await submitFinanceBulkTimesheetDecision(ids, input);
      if (!res.success) {
        return NextResponse.json({ error: res.error }, { status: statusFor(res.error) });
      }
      return NextResponse.json({ success: true, ...res.data });
    }

    if (typeof id === "string") {
      const res = await submitFinanceTimesheetDecision(id, input);
      if (!res.success) {
        return NextResponse.json({ error: res.error }, { status: statusFor(res.error) });
      }
      return NextResponse.json({ success: true, ...res.data });
    }

    return NextResponse.json({ error: "Provide `id` or `ids`." }, { status: 400 });
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message }, { status: 400 });
  }
}
