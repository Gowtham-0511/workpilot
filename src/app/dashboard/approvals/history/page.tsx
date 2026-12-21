import React from "react";
import BackToApprovalsLink from "@/components/approvals/BackToApprovalsLink";
import { getCurrentUser } from "@/lib/auth";
import { getApprovalHistory } from "@/actions/approvals";
import HistoryClient from "@/components/HistoryClient";
import { History } from "lucide-react";

export default async function HistoryPage() {
  const user = await getCurrentUser();
  if (!user) return null;

  const historyRes = await getApprovalHistory(user.id);
  const initialLogs = historyRes.success && historyRes.data ? historyRes.data : [];

  return (
    <div className="space-y-8 animate-in fade-in duration-300">
      <div className="flex flex-col gap-2">
        <BackToApprovalsLink />
        <h1 className="text-3xl font-extrabold text-white tracking-tight sm:text-4xl bg-gradient-to-r from-blue-400 via-indigo-200 to-white bg-clip-text text-transparent flex items-center gap-3">
          <History className="h-9 w-9 text-indigo-400" />
          Approval History
        </h1>
        <p className="text-sm text-slate-400">
          Searchable audit trails of all submissions you have approved or rejected.
        </p>
      </div>

      <HistoryClient initialLogs={initialLogs} />
    </div>
  );
}
