import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Tag } from "@/components/Bits";
import { BackLink, PillButton } from "@/components/Buttons";
import { ArrowLeftIcon, PencilIcon } from "@/components/icons";
import { Screen } from "@/components/Screen";
import { Shared } from "@/components/Transitions";
import { getCoffeeRecipes } from "@/data/repo";
import type { Recipe } from "@/data/types";
import { fill, LANGUAGE_TAG, t } from "@/i18n";
import { requireProfile } from "@/lib/auth";
import { fitVar } from "@/lib/fit";
import { formatGrind, formatNum } from "@/lib/format";
import { recipeName, ticketMeta } from "@/lib/recipe";
import { FORWARD, shared } from "@/lib/transitions";
import styles from "./coffee.module.css";

export const metadata: Metadata = { title: t.titles.coffee };

/**
 * A coffee's recipes (not in the mockup): the dial only says which grind for which coffee; the
 * recipes, mine and other people's, are extra content and live here.
 */
export default function CoffeePage({ params }: PageProps<"/coffee/[id]">) {
  return (
    <Suspense fallback={<Screen />}>
      <CoffeeRecipes params={params} />
    </Suspense>
  );
}

async function CoffeeRecipes({ params }: { params: PageProps<"/coffee/[id]">["params"] }) {
  await requireProfile();
  const data = await getCoffeeRecipes((await params).id);
  if (!data) notFound();
  const { coffee, entry, mine, others } = data;

  return (
    <Screen>
      <div className={styles.top}>
        <BackLink href="/" icon={<ArrowLeftIcon />}>
          {t.coffee.back}
        </BackLink>
        {entry && (
          <span className="t-label muted">
            {fill(t.coffee.grind, { grind: formatGrind(entry.grind) })}
          </span>
        )}
      </div>

      <header className={styles.header}>
        <p className="t-label muted">{t.coffee.kicker}</p>
        <Shared name={shared.coffee(coffee.id)}>
          <h1 className={`${styles.title} t-display`} style={fitVar(coffee.region)}>
            {coffee.region}
          </h1>
        </Shared>
        <p className={styles.origin}>
          {entry
            ? fill(t.common.originNumber, {
                country: coffee.country.toLocaleUpperCase(LANGUAGE_TAG),
                num: formatNum(entry.num),
              })
            : coffee.country.toLocaleUpperCase(LANGUAGE_TAG)}
        </p>
      </header>

      {mine.length === 0 && others.length === 0 && <p className={styles.empty}>{t.coffee.empty}</p>}
      {mine.length > 0 && (
        <RecipeList
          id="mine"
          heading={fill(t.coffee.mine, { n: mine.length })}
          region={coffee.region}
          recipes={mine.map(({ recipe, published }) => ({ recipe, draft: !published }))}
        />
      )}
      {others.length > 0 && (
        <RecipeList
          id="others"
          heading={fill(t.coffee.others, { n: others.length })}
          region={coffee.region}
          recipes={others.map((recipe) => ({ recipe, author: recipe.author }))}
        />
      )}

      <div className={styles.actions}>
        <PillButton
          variant="ink"
          href={`/coffee/${coffee.id}/write`}
          transitionTypes={FORWARD}
          icon={<PencilIcon />}
        >
          {t.coffee.write}
        </PillButton>
      </div>
    </Screen>
  );
}

function RecipeList({
  id,
  heading,
  region,
  recipes,
}: {
  id: string;
  heading: string;
  region: string;
  recipes: { recipe: Recipe; draft?: boolean; author?: string }[];
}) {
  return (
    <section className={styles.section} aria-labelledby={id}>
      <h2 id={id} className="t-label muted">
        {heading}
      </h2>
      <ol className={styles.list}>
        {recipes.map(({ recipe: r, draft, author }) => (
          <li key={r.id}>
            <Link
              href={`/recipe/${r.id}`}
              transitionTypes={FORWARD}
              prefetch
              className={styles.row}
            >
              <span className="t-label-xs muted">
                {[
                  fill(t.recipe.number, { num: formatNum(r.num) }),
                  author && fill(t.common.by, { author: author.toLocaleUpperCase(LANGUAGE_TAG) }),
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
              <Shared name={shared.title(r.id)}>
                <span className={`${styles.name} t-display`}>{recipeName(r, region)}</span>
              </Shared>
              <span className={styles.meta}>
                {[ticketMeta(r), `${t.common.grind} ${formatGrind(r.grind)}`].join(" · ")}
                {draft && <Tag>{t.common.draft}</Tag>}
              </span>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}
