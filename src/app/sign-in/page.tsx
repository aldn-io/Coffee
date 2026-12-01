import type { Metadata } from "next";
import { t, type ErrorKey } from "@/i18n";
import { Suspense } from "react";
import { Screen } from "@/components/Screen";
import { safeNext } from "@/lib/auth-paths";
import { SignInForm } from "./SignInForm";

export const metadata: Metadata = { title: t.titles.signIn };

/** ?error= values set by the auth routes. */
const ERRORS: Record<string, ErrorKey> = { link: "linkExpired", sso: "ssoFailed" };

/** Not in the mockup: sign in with a link + code by e-mail (SSO button when configured). */
export default function SignInPage({ searchParams }: PageProps<"/sign-in">) {
  return (
    <Suspense fallback={<Screen />}>
      <SignIn searchParams={searchParams} />
    </Suspense>
  );
}

async function SignIn({ searchParams }: { searchParams: PageProps<"/sign-in">["searchParams"] }) {
  const params = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  return (
    <SignInForm
      next={safeNext(one(params.next))}
      error={ERRORS[one(params.error) ?? ""]}
      ssoLabel={
        process.env.SUPABASE_SSO_PROVIDER
          ? (process.env.NEXT_PUBLIC_SSO_LABEL ?? t.signIn.ssoDefault)
          : null
      }
      localMailbox={localMailbox()}
    />
  );
}

/**
 * Where sign-in e-mails land against the local stack, where none really leaves: its Mailpit
 * (supabase/config.jsonc). Elsewhere they reach people's inboxes.
 */
function localMailbox(): string | null {
  const url = process.env.SUPABASE_URL ?? "";
  return /^http:\/\/(127\.0\.0\.1|localhost):54321/.test(url) ? "http://127.0.0.1:54324" : null;
}
