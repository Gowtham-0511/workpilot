"use client";

import { AlertCircle, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function Error({ reset }: { reset: () => void }) {
  return (
    <div
      role="alert"
      className="mx-auto flex max-w-lg flex-col items-center justify-center rounded-xl border border-border bg-card px-6 py-12 text-center"
    >
      <div className="flex size-10 items-center justify-center rounded-lg bg-destructive/10 text-destructive">
        <AlertCircle className="size-5" strokeWidth={1.75} />
      </div>
      <h2 className="mt-4 text-base font-semibold text-foreground">
        Unable to load approval workflows
      </h2>
      <p className="mt-1.5 text-sm text-muted-foreground">
        We could not retrieve workflow policies and routing configurations.
        Check your connection and try reloading.
      </p>
      <Button onClick={reset} size="lg" className="mt-5 gap-2">
        <RotateCcw className="size-4" />
        <span>Try again</span>
      </Button>
    </div>
  );
}
