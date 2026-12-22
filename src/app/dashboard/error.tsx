"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { startTransition } from "react";
import { AlertCircle, ArrowLeft, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function DashboardError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const router = useRouter();

  // refresh() reloads the server data; reset() alone would show the same failure again.
  const handleRetry = () =>
    startTransition(() => {
      router.refresh();
      reset();
    });

  return (
    <main className="flex min-h-dvh items-center justify-center bg-background p-6">
      <div
        role="alert"
        className="flex w-full max-w-md flex-col items-center rounded-2xl border border-border bg-card p-8 text-center"
      >
        <AlertCircle className="size-6 text-destructive" />
        <h1 className="mt-4 font-display text-lg font-bold text-foreground">This page could not be loaded</h1>
        <p className="mt-1.5 text-sm text-muted-foreground">
          You are still signed in. This is often a brief connection problem, so please try again.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <Button onClick={handleRetry} size="sm" className="gap-1.5 font-semibold">
            <RotateCcw className="size-3.5" />
            <span>Try Again</span>
          </Button>
          <Button variant="outline" size="sm" asChild className="gap-1.5">
            <Link href="/dashboard">
              <ArrowLeft className="size-3.5" />
              <span>Dashboard</span>
            </Link>
          </Button>
        </div>
      </div>
    </main>
  );
}
