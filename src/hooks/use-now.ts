"use client";

import * as React from "react";

/**
 * Shared 1-second clock backed by a single interval. Uses useSyncExternalStore
 * so it is hydration-safe and never calls setState inside an effect.
 * Returns `null` on the server / first paint, then the live Date on the client.
 */

let now = Date.now();
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | null = null;

function subscribe(callback: () => void): () => void {
  listeners.add(callback);
  if (!timer) {
    timer = setInterval(() => {
      now = Date.now();
      listeners.forEach((listener) => listener());
    }, 1000);
  }
  return () => {
    listeners.delete(callback);
    if (listeners.size === 0 && timer) {
      clearInterval(timer);
      timer = null;
    }
  };
}

export function useNow(): Date | null {
  const ts = React.useSyncExternalStore(
    subscribe,
    () => now,
    () => 0
  );
  return ts ? new Date(ts) : null;
}
