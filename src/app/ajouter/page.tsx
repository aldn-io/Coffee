import type { Metadata } from "next";
import { Suspense } from "react";
import { Screen } from "@/components/Screen";
import { getNextCoffeeNum } from "@/data/repo";
import { formatNum } from "@/lib/format";
import { Etiquette } from "./Etiquette";

export const metadata: Metadata = { title: "Ajouter un café" };

/** L'étiquette: scan, photograph or type a coffee; it comes out of a printer as a label. */
export default function AddCoffeePage() {
  return (
    <Suspense fallback={<Screen tone="ink" />}>
      <AddCoffee />
    </Suspense>
  );
}

async function AddCoffee() {
  const num = await getNextCoffeeNum();
  return <Etiquette nextNum={formatNum(num)} />;
}
