export const INPUT_CLASS =
  "h-9 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground/80 transition-colors outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30 disabled:cursor-not-allowed disabled:opacity-50";

export const SELECT_CLASS =
  "h-9 w-full rounded-lg border border-input bg-background px-2.5 text-sm text-foreground transition-colors outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30 disabled:cursor-not-allowed disabled:opacity-50";

export const LABEL_CLASS = "block text-xs font-medium text-foreground";

export function segmentClass(active: boolean): string {
  return `h-9 rounded-lg border px-3 text-xs font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/30 ${active
    ? "border-primary bg-primary/[0.08] text-primary"
    : "border-border bg-background text-muted-foreground hover:bg-muted/50 hover:text-foreground"
  }`;
}
