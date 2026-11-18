import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div
      role="status"
      aria-label="Loading approval workflows"
      className="mx-auto min-w-0 max-w-[1400px] space-y-6 text-foreground"
    >
      <span className="sr-only">Loading approval workflows…</span>
      <div aria-hidden="true" className="space-y-6">
        {/* Header Skeleton */}
        <header className="flex flex-col gap-4 border-b border-border pb-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-2">
            <Skeleton className="h-8 w-56" />
            <Skeleton className="h-4 w-[32rem] max-w-full" />
          </div>
          <div className="flex flex-wrap gap-4">
            <Skeleton className="h-4 w-16" />
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-4 w-24" />
          </div>
        </header>

        {/* Governance Ledger Strip Skeleton */}
        <div className="grid grid-cols-1 divide-y divide-border rounded-xl border border-border bg-card sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="space-y-3 p-4 lg:px-5">
              <Skeleton className="h-3.5 w-28" />
              <Skeleton className="h-7 w-24" />
              <Skeleton className="h-3.5 w-40 max-w-full" />
            </div>
          ))}
        </div>

        {/* Command & Filter Bar Skeleton */}
        <div className="space-y-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <Skeleton className="h-9 w-36 rounded-lg" />
              <Skeleton className="h-9 w-36 rounded-lg" />
              <Skeleton className="h-9 w-32 rounded-lg" />
            </div>
            <div className="flex items-center gap-2">
              <Skeleton className="h-9 w-28 rounded-lg" />
              <Skeleton className="h-9 w-20 rounded-lg" />
            </div>
          </div>

          <div className="flex flex-col gap-3 border-y border-border py-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-1 flex-col gap-2.5 sm:flex-row sm:items-center">
              <Skeleton className="h-9 w-full max-w-md rounded-lg" />
              <Skeleton className="h-9 w-56 rounded-lg" />
            </div>
            <div className="flex items-center gap-2">
              <Skeleton className="h-9 w-40 rounded-lg" />
              <Skeleton className="h-9 w-40 rounded-lg" />
            </div>
          </div>
        </div>

        {/* 2-Column Matrix Skeleton */}
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="overflow-hidden rounded-xl border border-border bg-card"
            >
              <div className="space-y-2.5 p-5">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <Skeleton className="h-5 w-48" />
                    <Skeleton className="h-5 w-10 rounded-md" />
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Skeleton className="size-8 rounded-lg" />
                    <Skeleton className="size-8 rounded-lg" />
                    <Skeleton className="size-8 rounded-lg" />
                  </div>
                </div>
                <Skeleton className="h-4 w-3/4" />
              </div>
              <div className="divide-y divide-border border-t border-border">
                <div className="flex items-center justify-between bg-muted/30 px-5 py-2">
                  <Skeleton className="h-3 w-28" />
                  <Skeleton className="h-3 w-14" />
                </div>
                <div className="flex items-center justify-between px-5 py-2.5">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-4 w-40" />
                </div>
                <div className="flex items-center justify-between px-5 py-2.5">
                  <Skeleton className="h-4 w-36" />
                  <Skeleton className="h-4 w-32" />
                </div>
              </div>
              <div className="flex items-center justify-between border-t border-border bg-muted/20 px-5 py-3">
                <Skeleton className="h-4 w-44" />
                <div className="flex items-center gap-2">
                  <Skeleton className="h-8 w-28 rounded-lg" />
                  <Skeleton className="h-8 w-24 rounded-lg" />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
