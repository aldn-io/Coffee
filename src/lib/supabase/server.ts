import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies, headers } from "next/headers";
import { sessionCookieOptions } from "./cookies";
import type { Database } from "./database.types";

/**
 * Read when the server runs, not at build time (not NEXT_PUBLIC_: the browser never talks to
 * Supabase), so one image runs against any Supabase: the local stack, or another one.
 */
export function supabaseEnv() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) {
    throw new Error("Missing SUPABASE_URL / SUPABASE_PUBLISHABLE_KEY (see .env.example).");
  }
  return { url, key };
}

/**
 * Supabase client acting as the signed-in user (row level security applies).
 * Reads the session from cookies; token refresh writes them back from `proxy.ts`,
 * Server Actions and Route Handlers (Server Components cannot set cookies).
 */
export async function createClient() {
  const { url, key } = supabaseEnv();
  const store = await cookies();
  const proto = (await headers()).get("x-forwarded-proto");
  return createServerClient<Database>(url, key, {
    cookieOptions: sessionCookieOptions(proto),
    cookies: {
      getAll: () => store.getAll(),
      setAll: (toSet) => {
        try {
          toSet.forEach(({ name, value, options }) => store.set(name, value, options));
        } catch {
          // Called from a Server Component: proxy.ts refreshes the session instead.
        }
      },
    },
  });
}
