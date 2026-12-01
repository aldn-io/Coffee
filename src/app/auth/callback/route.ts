import type { NextRequest } from "next/server";
import { localRedirect, safeNext } from "@/lib/auth-paths";
import { createClient } from "@/lib/supabase/server";

/** Return from an SSO provider (OAuth/OIDC with PKCE): trade the code for a session. */
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const next = safeNext(request.nextUrl.searchParams.get("next"));
  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return localRedirect(next);
  }
  return localRedirect("/sign-in?error=sso");
}
