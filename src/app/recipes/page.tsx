import type { Metadata } from "next";
import { fill, LANGUAGE_TAG, t } from "@/i18n";
import Link from "next/link";
import { Suspense } from "react";
import { Tag } from "@/components/Bits";
import { BackLink } from "@/components/Buttons";
import { ArrowLeftIcon } from "@/components/icons";
import { WarmCup } from "@/components/cup/WarmCup";
import { Screen } from "@/components/Screen";
import { getMyRecipes } from "@/data/repo";
import { requireProfile } from "@/lib/auth";
import { formatNum } from "@/lib/format";
import { recipeName, ticketMeta } from "@/lib/recipe";
import { FORWARD } from "@/lib/transitions";
import styles from "./recipes.module.css";

export const metadata: Metadata = { title: t.titles.recipes };

/** My recipes (not in the mockup): every recipe you wrote, opened from the counter. */
export default function MyRecipesPage() {
  return (
    <Suspense fallback={<Screen />}>
      <MyRecipes />
    </Suspense>
  );
}

async function MyRecipes() {
  await requireProfile();
  const mine = await getMyRecipes();

  return (
    <Screen>
      <div className={styles.top}>
        <BackLink href="/profile" icon={<ArrowLeftIcon />}>
          {t.recipes.back}
        </BackLink>
        <span className="t-label muted">{fill(t.recipes.count, { n: mine.length })}</span>
      </div>
      <header className={styles.header}>
        <p className="t-label muted">{t.recipes.kicker}</p>
        <h1 className={`${styles.title} t-display`}>{t.recipes.heading}</h1>
      </header>

      {mine.length === 0 ? (
        <p className={styles.empty}>{t.recipes.empty}</p>
      ) : (
        <ol className={styles.list}>
          {mine.map(({ recipe: r, coffee, published }) => (
            <li key={r.id}>
              <Link
                href={`/recipe/${r.id}`}
                transitionTypes={FORWARD}
                prefetch
                className={styles.row}
              >
                <span className="t-label-xs muted">
                  {fill(t.common.originNumber, {
                    country: coffee.country.toLocaleUpperCase(LANGUAGE_TAG),
                    num: formatNum(r.num),
                  })}
                </span>
                <span className={`${styles.name} t-display`}>{recipeName(r, coffee.region)}</span>
                <span className={styles.meta}>
                  {ticketMeta(r)}
                  {!published && <Tag>{t.common.private}</Tag>}
                </span>
              </Link>
            </li>
          ))}
        </ol>
      )}
      <WarmCup />
    </Screen>
  );
}
