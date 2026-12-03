import type { Metadata } from "next";
import { fill, LANGUAGE_TAG, t } from "@/i18n";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Screen } from "@/components/Screen";
import { getRecipe } from "@/data/repo";
import { formatNum } from "@/lib/format";
import { recipeName } from "@/lib/recipe";
import { Guided } from "./Guided";

export const metadata: Metadata = { title: t.titles.play };

/** Guided mode: guided brew, one step per slot, the cup shows progress. */
export default function PlayPage({ params }: PageProps<"/recipe/[id]/play">) {
  return (
    <Suspense fallback={<Screen fit="fixed" />}>
      <Play params={params} />
    </Suspense>
  );
}

async function Play({ params }: { params: PageProps<"/recipe/[id]/play">["params"] }) {
  const data = await getRecipe((await params).id);
  if (!data) notFound();
  const { recipe: r, coffee, mine, published, myRating } = data;

  return (
    <Guided
      recipeId={r.id}
      heading={fill(t.play.heading, {
        name: recipeName(r, coffee.region).toLocaleUpperCase(LANGUAGE_TAG),
        num: formatNum(r.num),
      })}
      steps={r.steps}
      rating={published && !mine ? { initial: myRating } : undefined}
    />
  );
}
