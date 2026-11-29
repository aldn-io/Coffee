import type { Metadata } from "next";
import { Suspense } from "react";
import { Screen } from "@/components/Screen";
import { safeNext } from "@/lib/auth-paths";
import { SignInForm } from "./SignInForm";

export const metadata: Metadata = { title: "Connexion — Ma caféothèque" };

const ERRORS: Record<string, string> = {
  lien: "Ce lien a expiré ou a déjà servi. Demande-en un nouveau.",
  sso: "La connexion SSO n’a pas abouti. Réessaie ou utilise ton e-mail.",
};

/** Not in the mockup: sign in with a link + code by e-mail (SSO button when configured). */
export default function SignInPage({ searchParams }: PageProps<"/connexion">) {
  return (
    <Suspense fallback={<Screen />}>
      <SignIn searchParams={searchParams} />
    </Suspense>
  );
}

async function SignIn({ searchParams }: { searchParams: PageProps<"/connexion">["searchParams"] }) {
  const params = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  return (
    <SignInForm
      next={safeNext(one(params.next))}
      error={ERRORS[one(params.erreur) ?? ""]}
      ssoLabel={
        process.env.SUPABASE_SSO_PROVIDER ? (process.env.NEXT_PUBLIC_SSO_LABEL ?? "SSO") : null
      }
      localMailbox={localMailbox()}
    />
  );
}

/** Local Supabase sends no real e-mail: they land in its Mailpit inbox (supabase/config.jsonc). */
function localMailbox(): string | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  return /^http:\/\/(127\.0\.0\.1|localhost):54321/.test(url) ? "http://127.0.0.1:54324" : null;
}
