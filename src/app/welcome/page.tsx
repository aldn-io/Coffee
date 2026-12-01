import type { Metadata } from "next";
import { t } from "@/i18n";
import { Suspense } from "react";
import { Screen } from "@/components/Screen";
import { getCurrentUser } from "@/lib/auth";
import { WelcomeForm } from "./WelcomeForm";

export const metadata: Metadata = { title: t.titles.welcome };

/** First sign-in without a name from SSO: ask for the first name that signs recipes. */
export default function WelcomePage() {
  return (
    <Suspense fallback={<Screen />}>
      <Welcome />
    </Suspense>
  );
}

async function Welcome() {
  const user = await getCurrentUser();
  return <WelcomeForm current={user.firstName ?? ""} />;
}
