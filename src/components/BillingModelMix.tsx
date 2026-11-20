import type { BillingModelBreakdownItem } from "@/lib/billing-models/rules";
import { isInvoiceableBehavior } from "@/lib/billing-models/rules";

/** Fixed palette, cycled by position, so finance-defined models always get a color. */
const SEGMENT_COLORS = [
  "bg-sky-500",
  "bg-amber-500",
  "bg-violet-500",
  "bg-emerald-500",
  "bg-rose-500",
  "bg-teal-500",
  "bg-orange-500",
  "bg-slate-500",
] as const;

export function billableSharePercent(
  breakdown: BillingModelBreakdownItem[],
  total: number
): number {
  if (total === 0) return 0;
  const billable = breakdown
    .filter((item) => isInvoiceableBehavior(item.behavior))
    .reduce((sum, item) => sum + item.count, 0);
  return Math.round((billable / total) * 100);
}

interface BillingModelMixProps {
  breakdown: BillingModelBreakdownItem[];
  total: number;
  emptyLabel: string;
}

/** Segmented bar and legend showing how records are spread across billing models. */
export default function BillingModelMix({ breakdown, total, emptyLabel }: BillingModelMixProps) {
  const items = breakdown.map((item, index) => ({
    ...item,
    color: SEGMENT_COLORS[index % SEGMENT_COLORS.length],
    percent: total > 0 ? (item.count / total) * 100 : 0,
  }));

  return (
    <>
      {total > 0 ? (
        <div
          className="flex h-3 w-full overflow-hidden rounded-full bg-muted"
          role="img"
          aria-label={items.map((item) => `${item.name}: ${item.count}`).join(", ")}
        >
          {items
            .filter((item) => item.count > 0)
            .map((item) => (
              <div
                key={item.id}
                className={`h-full ${item.color} transition-[width] duration-500`}
                style={{ width: `${item.percent}%` }}
                title={`${item.count} ${item.name}`}
              />
            ))}
        </div>
      ) : (
        <div className="flex h-3 w-full items-center justify-center rounded-full bg-muted text-[10px] text-muted-foreground">
          {emptyLabel}
        </div>
      )}

      <ul className="grid grid-cols-2 gap-x-3 gap-y-1.5 pt-1 text-xs sm:grid-cols-3">
        {items.map((item) => (
          <li key={item.id} className="flex min-w-0 items-center gap-1.5">
            <span className={`size-2 shrink-0 rounded-full ${item.color}`} aria-hidden="true" />
            <span className="truncate text-muted-foreground" title={item.name}>
              {item.name}:
            </span>
            <span className="font-semibold text-foreground tabular-nums">{item.count}</span>
          </li>
        ))}
      </ul>
    </>
  );
}
