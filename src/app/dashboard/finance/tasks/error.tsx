"use client";

import React from "react";
import Link from "next/link";
import { AlertCircle, RotateCcw, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";

  export default function Error({
    reset,
  }: {
    error: Error & { digest?: string };
    reset: () => void;
  }) {
    return (
      <div
        role="alert"
        className="flex min-h-[400px] flex-col items-center justify-center rounded-2xl border border-border bg-card p-8 text-center"
      >
        <div className="flex size-12 items-center justify-center rounded-lg text-destructive">
          <AlertCircle className="size-6" />
        </div>

        <h2 className="mt-4 font-display text-lg font-bold text-foreground">
          Unable to load task catalog
        </h2>
        <p className="mt-1.5 max-w-md text-sm text-muted-foreground">
          We could not load your tasks. Try again to reconnect to the catalog.
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <Button onClick={reset} size="sm" className="gap-1.5 font-semibold">
            <RotateCcw className="size-3.5" />
            <span>Try Again</span>
          </Button>

          <Button variant="outline" size="sm" asChild className="gap-1.5">
            <Link href="/dashboard/finance">
              <ArrowLeft className="size-3.5" />
              <span>Finance Dashboard</span>
            </Link>
          </Button>
        </div>
      </div>
    );
  }
