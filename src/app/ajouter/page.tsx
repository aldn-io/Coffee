import type { Metadata } from "next";
import { getNextCoffeeNum, getScanResult } from "@/data/repo";
import { formatNum } from "@/lib/format";
import { Etiquette } from "./Etiquette";

export const metadata: Metadata = { title: "Ajouter un café" };

/** L'étiquette: scan a bag; the coffee comes out of a printer as a label. P1 shows the end state. */
export default async function AddCoffeePage() {
  const [coffee, num] = await Promise.all([getScanResult(), getNextCoffeeNum()]);
  return (
    <Etiquette
      region={coffee.region}
      origin={`${coffee.country} · ${coffee.roaster}`}
      num={formatNum(num)}
      weight={coffee.weightG ? `${coffee.weightG} g` : ""}
      barcode={coffee.barcode ?? ""}
    />
  );
}
