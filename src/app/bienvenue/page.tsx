import type { Metadata } from "next";
import { Suspense } from "react";
import { Screen } from "@/components/Screen";
import { getCurrentUser } from "@/lib/auth";
import { WelcomeForm } from "./WelcomeForm";

export const metadata: Metadata = { title: "Bienvenue — Ma caféothèque" };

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
