import type { CookieOptionsWithName } from "@supabase/ssr";

/**
 * The session cookies. Only the server reads them (the browser never talks to Supabase), so
 * HttpOnly: a script in the page cannot take the session. Secure once the site is served over
 * HTTPS: behind the proxy the request says so in X-Forwarded-Proto; plain HTTP (local
 * development, e2e) keeps them usable.
 */
export function sessionCookieOptions(
  forwardedProto: string | null,
  protocol?: string,
): CookieOptionsWithName {
  const scheme = forwardedProto?.split(",")[0].trim() || protocol?.replace(/:$/, "");
  return { httpOnly: true, secure: scheme === "https", sameSite: "lax", path: "/" };
}
