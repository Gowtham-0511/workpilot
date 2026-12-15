import { Skeleton } from "@/components/ui/skeleton";

/**
 * Generic placeholder shown the moment a dashboard link is clicked, while the
 * server renders the next page. Keeps the sidebar and header in place.
 */
export function PageLoadingSkeleton({ label = "Loading page" }: { label?: string }) {
  return (
    <div role="status" aria-label={label} aria-live="polite" className="min-w-0 space-y-7 text-foreground">
      <span className="sr-only">{label}…</span>
      <div aria-hidden="true" className="space-y-7">
        <header className="space-y-2">
          <Skeleton className="h-3 w-40" />
          <div className="flex items-center gap-3">
            <Skeleton className="size-9 rounded-xl" />
            <Skeleton className="h-9 w-72 max-w-full" />
          </div>
          <Skeleton className="h-4 w-96 max-w-full" />
        </header>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-24 rounded-2xl" />
          ))}
        </div>
        <div className="space-y-3 rounded-2xl border border-border bg-card p-6 shadow-xs">
          <Skeleton className="h-5 w-48" />
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} className="h-10 w-full rounded-lg" />
          ))}
        </div>
      </div>
    </div>
  );
}
