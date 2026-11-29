import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Screen } from "@/components/Screen";
import { getEquipment, getProfile, getRecipe } from "@/data/repo";
import { requireProfile } from "@/lib/auth";
import { Editor } from "./Editor";

export const metadata: Metadata = { title: "Écrire ma partition" };

/** Écrire ma partition: a new recipe for this coffee, starting from the one being read. */
export default function WritePage({ params }: PageProps<"/partition/[id]/ecrire">) {
  return (
    <Suspense fallback={<Screen />}>
      <Write params={params} />
    </Suspense>
  );
}

async function Write({ params }: { params: PageProps<"/partition/[id]/ecrire">["params"] }) {
  await requireProfile();
  const [data, equipment, profile] = await Promise.all([
    getRecipe((await params).id),
    getEquipment(),
    getProfile(),
  ]);
  if (!data) notFound();
  const { recipe: r, coffee } = data;
  const machine = equipment.find((e) => e.type === "machine");
  const grinder = equipment.find((e) => e.type === "grinder");
  const gear = [machine?.model, grinder?.model].filter(Boolean).join(" · ").toUpperCase();

  return (
    <Editor
      sourceId={r.id}
      backHref={`/partition/${r.id}`}
      coffeeName={coffee.region.toUpperCase()}
      gear={gear}
      signature={profile.firstName.toUpperCase()}
      initial={{ grind: r.grind, dose: r.doseG, out: r.yieldG, time: r.timeS }}
    />
  );
}
