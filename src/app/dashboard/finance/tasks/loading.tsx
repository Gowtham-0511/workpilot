import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div role="status" aria-label="Loading task catalog" className="space-y-6">
      <span className="sr-only">Loading task catalog…</span>
      <div aria-hidden="true" className="space-y-6">
        <div>
          <div className="flex items-center gap-3">
            <Skeleton className="size-9 shrink-0 rounded-xl" />
            <Skeleton className="h-9 w-52 max-w-full sm:h-10" />
          </div>
          <Skeleton className="mt-2 h-4 w-full max-w-xl" />
        </div>
        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
          <div className="min-w-0 space-y-6">
            <div className="rounded-2xl border border-border bg-card p-4">
              <Skeleton className="h-10 w-full max-w-sm rounded-lg" />
            </div>
            <div className="overflow-hidden rounded-2xl border border-border bg-card">
              <div className="flex items-center justify-between gap-4 border-b border-border p-5">
                <Skeleton className="h-5 w-32" />
                <Skeleton className="h-5 w-16 rounded-full" />
              </div>
              <div className="divide-y divide-border">
                {Array.from({ length: 4 }, (_, index) => (
                  <div key={index} className="flex items-start justify-between gap-4 p-5">
                    <div className="min-w-0 flex-1 space-y-2">
                      <Skeleton className="h-5 w-36 max-w-full" />
                      <Skeleton className="h-4 w-full max-w-xs" />
                      <div className="flex gap-2 pt-1"><Skeleton className="h-5 w-14 rounded-full" /><Skeleton className="h-5 w-20 rounded-full" /></div>
                    </div>
                    <Skeleton className="h-7 w-16 shrink-0 rounded-lg" />
                  </div>
                ))}
              </div>
            </div>
          </div>
          <div className="rounded-2xl border border-border bg-card p-5">
            <div className="space-y-2 border-b border-border pb-4"><Skeleton className="h-6 w-28" /><Skeleton className="h-4 w-full" /></div>
            <div className="mt-5 space-y-4">
              <div className="space-y-2"><Skeleton className="h-3 w-20" /><Skeleton className="h-10 w-full rounded-lg" /></div>
              <div className="space-y-2"><Skeleton className="h-3 w-12" /><Skeleton className="h-10 w-full rounded-lg" /></div>
              <div className="space-y-2"><Skeleton className="h-3 w-36" /><Skeleton className="h-24 w-full rounded-lg" /></div>
              {[0, 1].map((index) => <div key={index} className="flex gap-3"><Skeleton className="size-4 shrink-0" /><div className="flex-1 space-y-2"><Skeleton className="h-4 w-24" /><Skeleton className="h-8 w-full" /></div></div>)}
              <div className="border-t border-border pt-4"><Skeleton className="h-9 w-28 rounded-lg" /></div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
