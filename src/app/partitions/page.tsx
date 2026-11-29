import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Tag } from "@/components/Bits";
import { BackLink } from "@/components/Buttons";
import { ArrowLeftIcon } from "@/components/icons";
import { Screen } from "@/components/Screen";
import { getMyRecipes } from "@/data/repo";
import { requireProfile } from "@/lib/auth";
import { formatNum } from "@/lib/format";
import { recipeName, ticketMeta } from "@/lib/recipe";
import { FORWARD } from "@/lib/transitions";
import styles from "./partitions.module.css";

export const metadata: Metadata = { title: "Mes partitions — Ma caféothèque" };

/** « Mes partitions » (not in the mockup): every recipe you wrote, from Le comptoir. */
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
        <BackLink href="/comptoir" icon={<ArrowLeftIcon />}>
          COMPTOIR
        </BackLink>
        <span className="t-label muted">{mine.length} PARTITIONS</span>
      </div>
      <header className={styles.header}>
        <p className="t-label muted">MES</p>
        <h1 className={`${styles.title} t-display`}>Partitions</h1>
      </header>

      {mine.length === 0 ? (
        <p className={styles.empty}>
          Aucune partition pour l’instant. Ajoute un café, puis écris la tienne avec le crayon de sa
          partition.
        </p>
      ) : (
        <ol className={styles.list}>
          {mine.map(({ recipe: r, coffee, published }) => (
            <li key={r.id}>
              <Link
                href={`/partition/${r.id}`}
                transitionTypes={FORWARD}
                prefetch
                className={styles.row}
              >
                <span className="t-label-xs muted">
                  {coffee.country.toUpperCase()} · N° {formatNum(r.num)}
                </span>
                <span className={`${styles.name} t-display`}>{recipeName(r, coffee.region)}</span>
                <span className={styles.meta}>
                  {ticketMeta(r)}
                  {!published && <Tag>BROUILLON</Tag>}
                </span>
              </Link>
            </li>
          ))}
        </ol>
      )}
    </Screen>
  );
}
