import type { Metadata } from "next";
import { Suspense } from "react";
import { Screen } from "@/components/Screen";
import { getEquipment } from "@/data/repo";
import { formatNum } from "@/lib/format";
import { Cartel } from "./Cartel";

export const metadata: Metadata = { title: "Ajouter un appareil" };

/** Le cartel: Claude identifies a photographed appliance; the result is a museum label. */
export default function AddEquipmentPage() {
  return (
    <Suspense fallback={<Screen tone="ink" />}>
      <AddEquipment />
    </Suspense>
  );
}

async function AddEquipment() {
  const equipment = await getEquipment();
  return <Cartel slot={formatNum(equipment.length + 1)} />;
}
