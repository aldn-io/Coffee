/** Only same-site paths are allowed after sign-in (no open redirect via ?next=). */
export function safeNext(next: string | null | undefined): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return "/";
  return next;
}

/**
 * Redirect to an in-app path with a relative Location. Behind a tunnel or reverse proxy the
 * server can see its own host (localhost:3000), not the one in the browser's address bar, so
 * an absolute URL built from the request would send the browser to the wrong place.
 */
export function localRedirect(path: string): Response {
  return new Response(null, { status: 307, headers: { Location: safeNext(path) } });
}
