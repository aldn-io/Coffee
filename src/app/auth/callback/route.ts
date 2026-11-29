import { NextResponse, type NextRequest } from "next/server";
import { safeNext } from "@/lib/auth-paths";
import { createClient } from "@/lib/supabase/server";

/** Return from an SSO provider (OAuth/OIDC with PKCE): trade the code for a session. */
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const next = safeNext(request.nextUrl.searchParams.get("next"));
  const target = request.nextUrl.clone();
  target.search = "";

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      target.pathname = next;
      return NextResponse.redirect(target);
    }
  }
  target.pathname = "/connexion";
  target.searchParams.set("erreur", "sso");
  return NextResponse.redirect(target);
}
