import type { RefreshedMicrosoftToken } from "./refreshMicrosoftAccessToken";

type RefreshFunction = (refreshToken: string) => Promise<RefreshedMicrosoftToken>;

/** Treat a cached token as expired slightly early so callers never get one that lapses mid-request. */
const EXPIRY_MARGIN_MS = 60_000;
/** A rejected refresh token (revoked, expired) is not retried for this long. */
const FAILURE_RETRY_MS = 5 * 60_000;

interface CacheEntry {
  pending: Promise<RefreshedMicrosoftToken>;
  validUntil: number;
}

/**
 * Auth.js cannot write cookies from server components or server actions, so a
 * token refreshed in the `jwt` callback there is never persisted, and the next
 * `auth()` call sees the same expired token. Without this memo, every page view
 * after expiry called Microsoft's token endpoint several times.
 *
 * Results (and, briefly, failures) are kept in process memory, keyed by the
 * refresh token the session cookie carries; concurrent callers share one
 * in-flight request.
 */
export function createCachedTokenRefresher(refresh: RefreshFunction, now: () => number = Date.now) {
  const entries = new Map<string, CacheEntry>();

  function pruneExpired() {
    const current = now();
    for (const [key, entry] of entries) {
      if (current >= entry.validUntil) entries.delete(key);
    }
  }

  return function refreshWithCache(refreshToken: string): Promise<RefreshedMicrosoftToken> {
    const cached = entries.get(refreshToken);
    if (cached && now() < cached.validUntil) return cached.pending;

    pruneExpired();
    const entry: CacheEntry = { pending: refresh(refreshToken), validUntil: Number.POSITIVE_INFINITY };
    entries.set(refreshToken, entry);
    entry.pending.then(
      (token) => {
        entry.validUntil = token.accessTokenExpires - EXPIRY_MARGIN_MS;
      },
      () => {
        entry.validUntil = now() + FAILURE_RETRY_MS;
      }
    );
    return entry.pending;
  };
}
