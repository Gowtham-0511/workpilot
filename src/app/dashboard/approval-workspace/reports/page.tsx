import Link from "next/link";
import { AlertCircle, BarChart3 } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { getDMReportsData } from "@/actions/dm";
import DMReportsClient from "@/components/DMReportsClient";

export default async function DMReportsPage() {
  const user = await getCurrentUser();
  if (!user) return null;
  const result = await getDMReportsData(user.id);
  return <div className="space-y-6 pb-6">
    <header className="flex flex-wrap items-center justify-between gap-4">
      <div><h1 className="flex items-center gap-3 font-display text-2xl font-semibold tracking-tight sm:text-3xl"><span className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary"><BarChart3 className="size-5" /></span>Delivery reports</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">A connected view of project hours, billing, approvals, and the people behind delivery.</p></div>
      {result.success && result.data && <p className="text-xs text-muted-foreground">Updated {new Date(result.data.generatedAt).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" })} IST</p>}
    </header>
    {result.success && result.data ? <DMReportsClient report={result.data} /> : <div role="alert" className="flex items-start gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-6"><AlertCircle className="mt-0.5 size-5 shrink-0 text-destructive" /><div><h2 className="font-semibold">Reports could not be loaded</h2><p className="mt-1 text-sm text-muted-foreground">{result.error}</p><Link href="/dashboard/approval-workspace/reports" className="mt-3 inline-block text-sm font-medium text-primary hover:underline">Try again</Link></div></div>}
  </div>;
}
