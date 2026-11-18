"use client";

import React, { useEffect } from "react";
import { AlertCircle, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function ErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Finance users directory error:", error);
  }, [error]);

  return (
    <div className="flex min-h-[400px] flex-col items-center justify-center rounded-2xl border border-destructive/20 bg-destructive/5 p-8 text-center">
      <div className="flex size-12 items-center justify-center rounded-2xl bg-destructive/10 text-destructive">
        <AlertCircle className="size-6" />
      </div>
      <h2 className="mt-4 text-lg font-semibold tracking-tight text-foreground">
        Failed to load employee directory
      </h2>
      <p className="mt-1.5 max-w-md text-xs text-muted-foreground leading-relaxed">
        {error.message ||
          "An error occurred while loading workforce personnel records, country statutory assignments, or reporting lines."}
      </p>
      <div className="mt-6 flex items-center gap-3">
        <Button
          size="sm"
          onClick={() => reset()}
          className="h-9 gap-1.5 text-xs font-semibold"
        >
          <RotateCcw className="size-3.5" />
          <span>Try again</span>
        </Button>
      </div>
    </div>
  );
}

