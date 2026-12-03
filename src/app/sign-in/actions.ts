"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { safeNext } from "@/lib/auth-paths";
import { fakeExternals } from "@/lib/capture/vision";
import { clientAddress, limiter } from "@/lib/rate-limit";
import { createClient } from "@/lib/supabase/server";
import type { ErrorKey } from "@/i18n";

export interface SignInState {
  step: "email" | "code";
  email: string;
  next: string;
  error?: ErrorKey;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Per visitor address, 5 codes sent and 10 tried per 15 minutes. Spares the e-mail quota, and
 * Supabase Auth's own limits, which see every visitor as one (all requests come from this
 * server). Not in e2e, which signs many accounts in from one address.
 */
const sends = limiter(5, 15 * 60_000);
const tries = limiter(10, 15 * 60_000);
function allowed(take: (key: string) => boolean, h: { get(name: string): string | null }) {
  return fakeExternals() || take(clientAddress(h.get("x-forwarded-for")));
}

/** Step 1: e-mail a sign-in link and a 6-digit code (supabase/templates/magic_link.html). */
export async function sendCode(_prev: SignInState, form: FormData): Promise<SignInState> {
  const email = String(form.get("email") ?? "")
    .trim()
    .toLowerCase();
  const next = safeNext(String(form.get("next") ?? "/"));
  if (!EMAIL.test(email)) {
    return { step: "email", email, next, error: "emailInvalid" };
  }

  const h = await headers();
  if (!allowed(sends, h)) return { step: "email", email, next, error: "tooManyAttempts" };
  const origin = h.get("origin") ?? `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: `${origin}/auth/confirm` },
  });
  if (error) {
    return {
      step: "email",
      email,
      next,
      error: error.status === 429 ? "emailRateLimited" : "emailNotSent",
    };
  }
  return { step: "code", email, next };
}

/** Step 2: the code from the e-mail opens the session (the link does the same in /auth/confirm). */
export async function verifyCode(_prev: SignInState, form: FormData): Promise<SignInState> {
  const email = String(form.get("email") ?? "")
    .trim()
    .toLowerCase();
  const next = safeNext(String(form.get("next") ?? "/"));
  const state: SignInState = { step: "code", email, next };
  const token = String(form.get("code") ?? "").replace(/\D/g, "");
  if (token.length !== 6) return { ...state, error: "codeLength" };
  if (!allowed(tries, await headers())) return { ...state, error: "tooManyAttempts" };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.verifyOtp({ email, token, type: "email" });
  if (error || !data.user) return { ...state, error: "codeInvalid" };

  // Someone new goes straight to the welcome screen: `next` would only redirect there, one more
  // navigation, and the browser's router would keep `next` as a redirect to it.
  const { data: profile } = await supabase
    .from("profiles")
    .select("first_name")
    .eq("id", data.user.id)
    .maybeSingle();
  redirect(profile?.first_name ? next : "/welcome");
}

/** Optional SSO (Pangolin's identity provider, through Supabase custom OIDC). Off unless configured. */
export async function signInWithSso(form: FormData) {
  const provider = process.env.SUPABASE_SSO_PROVIDER; // e.g. "custom:pangolin"
  if (!provider) return;
  const h = await headers();
  const origin = h.get("origin") ?? `http://${h.get("host")}`;
  const next = safeNext(String(form.get("next") ?? "/"));
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: provider as never,
    options: { redirectTo: `${origin}/auth/callback?next=${encodeURIComponent(next)}` },
  });
  if (error || !data.url) redirect("/sign-in?error=sso");
  redirect(data.url);
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/sign-in");
}
