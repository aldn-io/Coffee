import type { Metadata } from "next";
import { LANGUAGE_TAG, t } from "@/i18n";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Screen } from "@/components/Screen";
import { getEquipment, getProfile, getRecipe } from "@/data/repo";
import { requireProfile } from "@/lib/auth";
import { Editor } from "./Editor";

export const metadata: Metadata = { title: t.titles.edit };

/** Write my recipe: a new recipe for this coffee, starting from the one being read. */
export default function WritePage({ params }: PageProps<"/recipe/[id]/edit">) {
  return (
    <Suspense fallback={<Screen />}>
      <Write params={params} />
    </Suspense>
  );
}

async function Write({ params }: { params: PageProps<"/recipe/[id]/edit">["params"] }) {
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
  const gear = [machine?.model, grinder?.model]
    .filter(Boolean)
    .join(" · ")
    .toLocaleUpperCase(LANGUAGE_TAG);

  return (
    <Editor
      coffeeId={r.coffeeId}
      backHref={`/recipe/${r.id}`}
      coffeeName={coffee.region.toLocaleUpperCase(LANGUAGE_TAG)}
      gear={gear}
      signature={profile.firstName.toLocaleUpperCase(LANGUAGE_TAG)}
      initial={{ grind: r.grind, dose: r.doseG, out: r.yieldG, time: r.timeS }}
    />
  );
}
