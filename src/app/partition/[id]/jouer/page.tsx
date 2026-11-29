import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Screen } from "@/components/Screen";
import { getRecipe, getRecipeIds } from "@/data/repo";
import { formatNum } from "@/lib/format";
import { recipeName } from "@/lib/recipe";
import { Guided } from "./Guided";

export async function generateStaticParams() {
  return (await getRecipeIds()).map((id) => ({ id }));
}

export const metadata: Metadata = { title: "Jouer la partition" };

/** Jouer la partition: guided brew, one step per slot, the cup shows progress. */
export default function PlayPage({ params }: PageProps<"/partition/[id]/jouer">) {
  return (
    <Suspense fallback={<Screen fit="fixed" />}>
      <Play params={params} />
    </Suspense>
  );
}

async function Play({ params }: { params: PageProps<"/partition/[id]/jouer">["params"] }) {
  const data = await getRecipe((await params).id);
  if (!data) notFound();
  const { recipe: r, coffee } = data;

  return (
    <Guided
      recipeId={r.id}
      heading={`${recipeName(r, coffee.region).toUpperCase()} · N° ${formatNum(r.num)}`}
      steps={r.steps}
    />
  );
}
