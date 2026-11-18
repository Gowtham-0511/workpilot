import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div
      role="status"
      aria-label="Loading task catalog"
      className="min-w-0 space-y-8 text-foreground"
    >
      <span className="sr-only">Loading task catalog…</span>
      <div aria-hidden="true">
        {/* Header Skeleton */}
        <header>
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="space-y-2">
              <Skeleton className="h-3 w-44" />
              <div className="flex items-center gap-3">
                <Skeleton className="size-9 rounded-xl" />
                <Skeleton className="h-9 w-72" />
              </div>
              <Skeleton className="h-4 w-96 max-w-full" />
            </div>
            <div className="flex flex-wrap gap-2">
              <Skeleton className="h-8 w-28 rounded-lg" />
              <Skeleton className="h-8 w-32 rounded-lg" />
              <Skeleton className="h-8 w-36 rounded-lg" />
            </div>
          </div>
        </header>

        {/* Executive Governance Card Skeleton */}
        <div className="mt-8 rounded-2xl border border-border bg-card p-6 shadow-xs sm:p-7">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            {/* Panel 1 */}
            <div className="space-y-4">
              <div className="flex items-start justify-between">
                <div className="flex items-start gap-3">
                  <Skeleton className="size-10 rounded-xl" />
                  <div className="space-y-1.5">
                    <Skeleton className="h-4 w-32" />
                    <Skeleton className="h-3 w-48" />
                  </div>
                </div>
                <Skeleton className="h-8 w-12" />
              </div>
              <Skeleton className="h-3 w-full rounded-full" />
              <div className="grid grid-cols-2 gap-2">
                <Skeleton className="h-4 w-20" />
                <Skeleton className="h-4 w-24" />
              </div>
            </div>

            {/* Panel 2 */}
            <div className="space-y-4 lg:border-l lg:border-border lg:pl-6">
              <div className="flex items-start justify-between">
                <div className="flex items-start gap-3">
                  <Skeleton className="size-10 rounded-xl" />
                  <div className="space-y-1.5">
                    <Skeleton className="h-4 w-36" />
                    <Skeleton className="h-3 w-44" />
                  </div>
                </div>
                <Skeleton className="h-8 w-12" />
              </div>
              <Skeleton className="h-3 w-full rounded-full" />
              <div className="grid grid-cols-2 gap-3">
                <Skeleton className="h-14 rounded-lg" />
                <Skeleton className="h-14 rounded-lg" />
              </div>
            </div>

            {/* Panel 3 */}
            <div className="space-y-3 lg:border-l lg:border-border lg:pl-6">
              <div className="flex items-start gap-3">
                <Skeleton className="size-10 rounded-xl" />
                <div className="space-y-1.5">
                  <Skeleton className="h-4 w-28" />
                  <Skeleton className="h-3 w-40" />
                </div>
              </div>
              <div className="space-y-2">
                <Skeleton className="h-12 w-full rounded-lg" />
                <Skeleton className="h-12 w-full rounded-lg" />
                <Skeleton className="h-12 w-full rounded-lg" />
              </div>
            </div>
          </div>
        </div>

        {/* Workspace Action Bar Skeleton */}
        <div className="mt-8 flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1.5">
            <Skeleton className="h-6 w-52" />
            <Skeleton className="h-3.5 w-80 max-w-full" />
          </div>
          <div className="flex gap-2">
            <Skeleton className="h-9 w-28 rounded-lg" />
            <Skeleton className="h-9 w-32 rounded-lg" />
          </div>
        </div>

        {/* KPI Cards Skeleton */}
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-5">
          {[1, 2, 3, 4, 5].map((item) => (
            <div
              key={item}
              className={`flex items-center justify-between rounded-2xl border border-border bg-card p-5 shadow-xs ${
                item === 5 ? "col-span-2 sm:col-span-1" : ""
              }`}
            >
              <div className="space-y-2">
                <Skeleton className="h-3 w-16" />
                <Skeleton className="h-7 w-10" />
              </div>
              <Skeleton className="size-10 rounded-xl" />
            </div>
          ))}
        </div>

        {/* Search & Filters Skeleton */}
        <div className="mt-6 space-y-3">
          <div className="flex gap-3">
            <Skeleton className="h-10 flex-1 rounded-lg" />
            <Skeleton className="hidden h-10 w-28 rounded-lg sm:block" />
            <Skeleton className="hidden h-10 w-28 rounded-lg sm:block" />
            <Skeleton className="hidden h-10 w-28 rounded-lg sm:block" />
          </div>
          <div className="flex items-center justify-between">
            <Skeleton className="h-4 w-20" />
            <div className="flex gap-2">
              <Skeleton className="h-9 w-24 rounded-lg" />
              <Skeleton className="h-8 w-[72px] rounded-lg" />
            </div>
          </div>
        </div>

        {/* Card Grid Skeleton */}
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((item) => (
            <div
              key={item}
              className="flex flex-col rounded-2xl border border-border bg-card p-6 shadow-xs"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <Skeleton className="mt-1.5 size-2.5 rounded-full" />
                  <Skeleton className="h-5 w-36" />
                </div>
                <Skeleton className="h-5 w-14 rounded-full" />
              </div>
              <div className="mt-3 space-y-1.5">
                <Skeleton className="h-3.5 w-3/4" />
                <Skeleton className="h-3.5 w-1/2" />
              </div>
              <div className="mt-4 grid grid-cols-2 gap-3">
                {[1, 2].map((field) => (
                  <div
                    key={field}
                    className="space-y-2 rounded-lg border border-border bg-muted/30 p-3"
                  >
                    <Skeleton className="h-3 w-20" />
                    <Skeleton className="h-4 w-16" />
                  </div>
                ))}
              </div>
              <div className="mt-5 flex items-center justify-between border-t border-border pt-4">
                <Skeleton className="h-8 w-24 rounded-lg" />
                <Skeleton className="h-8 w-20 rounded-lg" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
