import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { DEV_REVISION_HEADER, devRevision, devRevisionEnabled } from "@/lib/dev-revision";
import { sessionCookieOptions } from "@/lib/supabase/cookies";

/** Pages reachable without a session (/version: which build is running, app/version/route.ts). */
const PUBLIC_PATHS = ["/sign-in", "/auth", "/version"];

/**
 * Runs before every page and prefetch: refreshes the Supabase session cookies, sends
 * signed-out visitors to /sign-in, and signed-in ones away from it. In development it also
 * stamps the cache revision (lib/dev-revision.ts).
 */
export async function proxy(request: NextRequest) {
  if (devRevisionEnabled) request.headers.set(DEV_REVISION_HEADER, String(devRevision()));
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_PUBLISHABLE_KEY!,
    {
      cookieOptions: sessionCookieOptions(
        request.headers.get("x-forwarded-proto"),
        request.nextUrl.protocol,
      ),
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (toSet) => {
          toSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          toSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    },
  );

  // Verifies the JWT (and refreshes it when expired). Do not run code between the
  // client creation and this call: it could log users out at random.
  const { data } = await supabase.auth.getClaims();
  const signedIn = Boolean(data?.claims);

  const { pathname, search } = request.nextUrl;
  const isPublic = PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));

  const redirectTo = (path: string) => {
    const url = request.nextUrl.clone();
    url.pathname = path;
    url.search = "";
    if (path === "/sign-in" && pathname !== "/") url.searchParams.set("next", pathname + search);
    const res = NextResponse.redirect(url);
    // Keep refreshed session cookies on the redirect.
    response.cookies.getAll().forEach((c) => res.cookies.set(c));
    return res;
  };

  if (!signedIn && !isPublic) return redirectTo("/sign-in");
  if (signedIn && pathname === "/sign-in") return redirectTo("/");
  return response;
}

export const config = {
  matcher: [
    // Everything except static assets.
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff2?|wasm|webmanifest)$).*)",
  ],
};
