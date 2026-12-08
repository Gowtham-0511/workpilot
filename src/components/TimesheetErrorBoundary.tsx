"use client";

import React from "react";
import Link from "next/link";
import { AlertCircle, ArrowLeft, RotateCcw, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";

interface TimesheetErrorBoundaryProps {
  children: React.ReactNode;
  employeeId?: string;
}

interface TimesheetErrorBoundaryState {
  hasError: boolean;
  errorMessage: string | null;
}

/**
 * Catches unexpected client-side exceptions inside the weekly timesheet matrix
 * so invalid input or corrupt cached draft state cannot crash the entire page.
 */
export default class TimesheetErrorBoundary extends React.Component<
  TimesheetErrorBoundaryProps,
  TimesheetErrorBoundaryState
> {
  constructor(props: TimesheetErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: null };
  }

  static getDerivedStateFromError(error: Error): TimesheetErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || "An unexpected error occurred in the timesheet view.",
    };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error("TimesheetErrorBoundary caught an error:", error, errorInfo);
  }

  handleRetry = () => {
    this.setState({ hasError: false, errorMessage: null });
  };

  handleClearDraftAndRetry = () => {
    try {
      if (typeof window !== "undefined") {
        const prefix = this.props.employeeId
          ? `workpilot_timesheet_draft_${this.props.employeeId}_`
          : "workpilot_timesheet_draft_";
        const keysToRemove: string[] = [];
        for (let i = 0; i < localStorage.length; i++) {
          const key = localStorage.key(i);
          if (key && key.startsWith(prefix)) {
            keysToRemove.push(key);
          }
        }
        keysToRemove.forEach((key) => localStorage.removeItem(key));
      }
    } catch (e) {
      console.warn("Unable to clear cached timesheet drafts:", e);
    }
    this.setState({ hasError: false, errorMessage: null });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          className="flex min-h-[360px] flex-col items-center justify-center rounded-3xl border border-destructive/30 bg-card p-8 text-center shadow-sm"
        >
          <div className="flex size-12 items-center justify-center rounded-xl bg-destructive/10 text-destructive">
            <AlertCircle className="size-6" />
          </div>

          <h2 className="mt-4 font-display text-lg font-bold text-foreground">
            Something went wrong with the timesheet grid
          </h2>
          <p className="mt-1.5 max-w-md text-sm text-muted-foreground">
            {this.state.errorMessage ||
              "An unexpected error occurred while displaying your timesheet. Your saved server entries are safe."}
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Button onClick={this.handleRetry} size="sm" className="gap-1.5 font-semibold">
              <RotateCcw className="size-3.5" />
              <span>Try Again</span>
            </Button>

            <Button
              onClick={this.handleClearDraftAndRetry}
              variant="outline"
              size="sm"
              className="gap-1.5"
            >
              <Trash2 className="size-3.5" />
              <span>Reset Unsaved Local Draft</span>
            </Button>

            <Button variant="outline" size="sm" asChild className="gap-1.5">
              <Link href="/dashboard/employee">
                <ArrowLeft className="size-3.5" />
                <span>Employee Dashboard</span>
              </Link>
            </Button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
