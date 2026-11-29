"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { safeNext } from "@/lib/auth-paths";
import { createClient } from "@/lib/supabase/server";

export interface SignInState {
  step: "email" | "code";
  email: string;
  next: string;
  error?: string;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Step 1: e-mail a sign-in link and a 6-digit code (supabase/templates/magic_link.html). */
export async function sendCode(_prev: SignInState, form: FormData): Promise<SignInState> {
  const email = String(form.get("email") ?? "")
    .trim()
    .toLowerCase();
  const next = safeNext(String(form.get("next") ?? "/"));
  if (!EMAIL.test(email)) {
    return { step: "email", email, next, error: "Cette adresse ne ressemble pas à un e-mail." };
  }

  const h = await headers();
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
      error:
        error.status === 429
          ? "Trop de demandes : réessaie dans une minute."
          : "L’e-mail n’a pas pu partir. Réessaie.",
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
  if (token.length !== 6) return { ...state, error: "Le code a six chiffres." };

  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ email, token, type: "email" });
  if (error) return { ...state, error: "Ce code ne marche pas ou a expiré." };
  redirect(next);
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
  if (error || !data.url) redirect("/connexion?erreur=sso");
  redirect(data.url);
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/connexion");
}
