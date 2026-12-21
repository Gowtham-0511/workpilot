"use client";

import React, { useMemo, useState } from "react";
import { CheckCircle2, XCircle, Search, ClipboardList, CalendarDays, MessageSquare } from "lucide-react";
import type { ApprovalHistoryItem } from "@/lib/approvals/historyService";

interface HistoryClientProps {
  initialLogs: ApprovalHistoryItem[];
}

function searchText(item: ApprovalHistoryItem) {
  return [item.type, item.action === "APPROVE" ? "approved" : "rejected", item.employeeName, item.title, item.period, item.summary, item.comment]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
}

function HistoryRow({ item }: { item: ApprovalHistoryItem }) {
  const approved = item.action === "APPROVE";
  return (
    <li className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0 space-y-1">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          {item.type}
          {item.employeeName ? ` · ${item.employeeName}` : ""}
        </p>
        <p className="text-sm font-semibold text-foreground">{item.title}</p>
        {item.period && (
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <CalendarDays className="size-3.5" aria-hidden />
            {item.period}
          </p>
        )}
        {item.summary && <p className="text-xs text-muted-foreground">{item.summary}</p>}
        {item.comment && (
          <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
            <MessageSquare className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            <span>{item.comment}</span>
          </p>
        )}
        <p className="text-[11px] text-muted-foreground">Decided {new Date(item.decidedAt).toLocaleString()}</p>
      </div>
      <span
        className={`inline-flex shrink-0 items-center gap-1 self-start rounded-full border px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wider ${
          approved ? "border-success/30 bg-success/10 text-success" : "border-destructive/30 bg-destructive/10 text-destructive"
        }`}
      >
        {approved ? <CheckCircle2 className="size-3" aria-hidden /> : <XCircle className="size-3" aria-hidden />}
        {approved ? "Approved" : "Rejected"}
      </span>
    </li>
  );
}

export default function HistoryClient({ initialLogs }: HistoryClientProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const filtered = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return term ? initialLogs.filter((item) => searchText(item).includes(term)) : initialLogs;
  }, [initialLogs, searchTerm]);

  return (
    <div className="space-y-6">
      <label className="flex items-center gap-3 rounded-xl border border-border bg-card px-4 py-3">
        <Search className="size-4 text-muted-foreground" aria-hidden />
        <span className="sr-only">Search approval history</span>
        <input
          type="search"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="Search by employee, leave type, status or comment…"
          className="flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
        />
      </label>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-12 text-center">
          <ClipboardList className="mx-auto size-10 text-muted-foreground" aria-hidden />
          <h3 className="mt-4 text-sm font-semibold text-foreground">
            {initialLogs.length === 0 ? "No history records" : "No matching records"}
          </h3>
          <p className="mt-1.5 text-xs text-muted-foreground">
            {initialLogs.length === 0 ? "Requests you approve or reject will show up here." : "Try a different search."}
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {filtered.map((item) => <HistoryRow key={item.id} item={item} />)}
        </ul>
      )}
    </div>
  );
}
