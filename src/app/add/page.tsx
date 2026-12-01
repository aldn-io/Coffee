import type { Metadata } from "next";
import { Suspense } from "react";
import { Screen } from "@/components/Screen";
import { t } from "@/i18n";
import { HomeLoader } from "../HomeLoader";

export const metadata: Metadata = { title: t.titles.addCoffee };

/** The same page as /, opened onto its add-coffee view (app/Home.tsx). */
export default function AddCoffeePage() {
  return (
    <Suspense fallback={<Screen fit="fixed" tone="ink" />}>
      <HomeLoader view="add" />
    </Suspense>
  );
}
