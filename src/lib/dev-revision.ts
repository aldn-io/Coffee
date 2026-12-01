/**
 * Development only: a counter that every write bumps (lib/auth.ts `invalidate`) and that the proxy
 * adds to every request as a header.
 *
 * `next dev` (16.4) keeps private cache entries in memory between requests and checks them
 * against tag expiry stamped with the wall clock, while the entries are stamped with the
 * monotonic clock. When the two drift apart (WSL2 steps the wall clock back, by seconds and more
 * as the server runs), entries made in the last seconds before a write survive `updateTag`, and
 * pages come back stale. Request headers are part of that cache key, so after a write every entry
 * misses instead. Production keeps no private entries across requests and never sends the header.
 */
export const DEV_REVISION_HEADER = "x-dev-revision";

// The proxy and the Server Actions are separate bundles in one process: share through globalThis.
const KEY = Symbol.for("cafeotheque.devRevision");
type Holder = { [KEY]?: number };

export const devRevisionEnabled = process.env.NODE_ENV === "development";

export function devRevision(): number {
  return (globalThis as Holder)[KEY] ?? 0;
}

export function bumpDevRevision() {
  (globalThis as Holder)[KEY] = devRevision() + 1;
}
