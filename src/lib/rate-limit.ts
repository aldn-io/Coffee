/**
 * At most `max` hits per key in any `windowMs` (a sliding window). Kept in this server process:
 * the app runs as one replica (deploy/k8s), and a restart forgets it.
 */
export function limiter(max: number, windowMs: number, now: () => number = Date.now) {
  const hits = new Map<string, number[]>();
  return (key: string): boolean => {
    const t = now();
    const recent = (hits.get(key) ?? []).filter((at) => t - at < windowMs);
    const allowed = recent.length < max;
    if (allowed) recent.push(t);
    hits.set(key, recent);
    // Idle keys go now and then, so the map does not grow with every visitor.
    if (hits.size > 10_000) {
      for (const [k, v] of hits) if (!v.length || t - v[v.length - 1] >= windowMs) hits.delete(k);
    }
    return allowed;
  };
}

/**
 * The visitor's address: the last X-Forwarded-For entry, the one the reverse proxy in front
 * added (earlier ones come from the client and prove nothing). Without a proxy, "direct".
 */
export function clientAddress(forwardedFor: string | null): string {
  return forwardedFor?.split(",").at(-1)?.trim() || "direct";
}
