"use client";

import * as React from "react";

type Theme = "light" | "dark" | "system";
type ResolvedTheme = "light" | "dark";

interface ThemeProviderState {
  theme: Theme;
  resolvedTheme: ResolvedTheme;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
}

const STORAGE_KEY = "workpilot-theme";

const ThemeProviderContext = React.createContext<ThemeProviderState | null>(
  null
);

/* ---- external store: persisted theme preference ---- */

const listeners = new Set<() => void>();

function subscribePreference(callback: () => void): () => void {
  listeners.add(callback);
  window.addEventListener("storage", callback);
  return () => {
    listeners.delete(callback);
    window.removeEventListener("storage", callback);
  };
}

function readPreference(): Theme {
  const stored = localStorage.getItem(STORAGE_KEY);
  return stored === "light" || stored === "dark" || stored === "system"
    ? stored
    : "system";
}

function writePreference(theme: Theme): void {
  localStorage.setItem(STORAGE_KEY, theme);
  listeners.forEach((listener) => listener());
}

/* ---- external store: OS color-scheme preference ---- */

function subscribeSystem(callback: () => void): () => void {
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  media.addEventListener("change", callback);
  return () => media.removeEventListener("change", callback);
}

function getSystemTheme(): ResolvedTheme {
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

interface ThemeProviderProps {
  children: React.ReactNode;
  defaultTheme?: Theme;
}

export function ThemeProvider({
  children,
  defaultTheme = "system",
}: ThemeProviderProps) {
  const theme = React.useSyncExternalStore(
    subscribePreference,
    readPreference,
    () => defaultTheme
  );
  const systemTheme = React.useSyncExternalStore(
    subscribeSystem,
    getSystemTheme,
    () => "light" as ResolvedTheme
  );

  const resolvedTheme: ResolvedTheme =
    theme === "system" ? systemTheme : theme;

  // Sync the resolved theme to the DOM (external system update — no setState).
  React.useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("dark", resolvedTheme === "dark");
    root.style.colorScheme = resolvedTheme;
  }, [resolvedTheme]);

  const setTheme = React.useCallback((next: Theme) => {
    writePreference(next);
  }, []);

  const toggleTheme = React.useCallback(() => {
    writePreference(resolvedTheme === "dark" ? "light" : "dark");
  }, [resolvedTheme]);

  const value = React.useMemo<ThemeProviderState>(
    () => ({ theme, resolvedTheme, setTheme, toggleTheme }),
    [theme, resolvedTheme, setTheme, toggleTheme]
  );

  return (
    <ThemeProviderContext.Provider value={value}>
      {children}
    </ThemeProviderContext.Provider>
  );
}

export function useTheme(): ThemeProviderState {
  const context = React.useContext(ThemeProviderContext);
  if (!context) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return context;
}

/**
 * Blocking script injected before hydration to apply the persisted theme and
 * avoid a flash of the wrong color scheme (FOUC).
 */
export const themeInitScript = `
(function () {
  try {
    var stored = localStorage.getItem("${STORAGE_KEY}");
    var system = window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light";
    var resolved = stored === "light" || stored === "dark" ? stored : system;
    var root = document.documentElement;
    root.classList.toggle("dark", resolved === "dark");
    root.style.colorScheme = resolved;
  } catch (e) {}
})();
`;
