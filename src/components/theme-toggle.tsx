"use client";

import { Moon, Sun } from "lucide-react";

import { cn } from "@/lib/utils";
import { useTheme } from "@/components/theme-provider";

interface ThemeToggleProps {
  className?: string;
  variant?: "icon" | "segmented";
}

export function ThemeToggle({ className, variant = "icon" }: ThemeToggleProps) {
  const { resolvedTheme, setTheme, toggleTheme } = useTheme();
  const isDark = resolvedTheme === "dark";

  if (variant === "segmented") {
    return (
      <div
        className={cn(
          "grid w-full grid-cols-2 rounded-lg bg-muted/60 p-1 text-xs font-medium border border-border/50",
          className
        )}
      >
        <button
          type="button"
          onClick={() => setTheme("light")}
          className={cn(
            "inline-flex items-center justify-center gap-2 rounded-md py-1.5 transition-all",
            !isDark
              ? "bg-card text-foreground shadow-sm font-semibold ring-1 ring-border/40"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          <Sun className="size-3.5" />
          <span>Light</span>
        </button>
        <button
          type="button"
          onClick={() => setTheme("dark")}
          className={cn(
            "inline-flex items-center justify-center gap-2 rounded-md py-1.5 transition-all",
            isDark
              ? "bg-card text-foreground shadow-sm font-semibold ring-1 ring-border/40"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          <Moon className="size-3.5" />
          <span>Dark</span>
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      title={isDark ? "Switch to light mode" : "Switch to dark mode"}
      className={cn(
        "group relative inline-flex size-9 items-center justify-center rounded-lg",
        "border border-border/70 bg-card/70 text-foreground shadow-sm backdrop-blur",
        "transition-colors hover:bg-accent hover:text-accent-foreground",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        "cursor-pointer",
        className
      )}
    >
      <Sun
        className={cn(
          "size-4 transition-all duration-300",
          isDark
            ? "scale-0 -rotate-90 opacity-0"
            : "scale-100 rotate-0 opacity-100"
        )}
      />
      <Moon
        className={cn(
          "absolute size-4 transition-all duration-300",
          isDark
            ? "scale-100 rotate-0 opacity-100"
            : "scale-0 rotate-90 opacity-0"
        )}
      />
    </button>
  );
}

