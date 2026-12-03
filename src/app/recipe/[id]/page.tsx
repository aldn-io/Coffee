import type { Metadata } from "next";
import { fill, LANGUAGE_TAG, t } from "@/i18n";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Tag, Ticket } from "@/components/Bits";
import { BackLink, IconButton, PillButton } from "@/components/Buttons";
import { ExtractionCurve } from "@/components/ExtractionCurve";
import { RatingLine } from "@/components/Rating";
import { ArrowLeftIcon, PencilIcon, TimerIcon } from "@/components/icons";
import { Screen } from "@/components/Screen";
import { Shared } from "@/components/Transitions";
import { getRecipe } from "@/data/repo";
import { formatDuration, formatNum, formatRatio, formatStepTime, grams } from "@/lib/format";
import { fitVar } from "@/lib/fit";
import { FORWARD, shared } from "@/lib/transitions";
import { extraTimes, extrasOf, recipeName, stepSummary, ticketMeta } from "@/lib/recipe";
import { RateRecipe } from "./RateRecipe";
import { WarmCup } from "./WarmCup";
import styles from "./recipe.module.css";

export const metadata: Metadata = { title: t.titles.recipe };

/** The recipe sheet: the recipe sheet. Compact summary; full steps live in guided mode. */
export default function PartitionPage({ params }: PageProps<"/recipe/[id]">) {
  return (
    <Suspense fallback={<Screen />}>
      <Sheet params={params} />
    </Suspense>
  );
}

async function Sheet({ params }: { params: PageProps<"/recipe/[id]">["params"] }) {
  const data = await getRecipe((await params).id);
  if (!data) notFound();
  const { recipe: r, coffee, others, stats, mine, published, myRating } = data;
  const extras = extrasOf(r);

  return (
    <Screen>
      <div className={styles.top}>
        <BackLink href={`/coffee/${r.coffeeId}`} icon={<ArrowLeftIcon />}>
          {t.recipe.back}
        </BackLink>
        <span className="t-label muted">{fill(t.recipe.number, { num: formatNum(r.num) })}</span>
      </div>

      <header className={styles.header}>
        <p className="t-label muted">
          {fill(t.recipe.origin, {
            country: coffee.country.toLocaleUpperCase(LANGUAGE_TAG),
            roaster: coffee.roaster.toLocaleUpperCase(LANGUAGE_TAG),
          })}
        </p>
        <Shared name={shared.title(r.id)}>
          <h1
            className={`${styles.title} t-display`}
            style={fitVar(recipeName(r, coffee.region), { wrap: true })}
          >
            {recipeName(r, coffee.region)}
          </h1>
        </Shared>
        <p className={styles.byline}>
          {[fill(t.recipe.byline, { author: r.author }), r.machine, r.grinder]
            .filter(Boolean)
            .join(" · ")}
        </p>
        <RatingLine stats={stats} className={styles.stats} />
      </header>

      <div className={styles.curve}>
        <ExtractionCurve
          preinfusionS={r.preinfusionS}
          timeS={r.timeS}
          yieldG={r.yieldG}
          extrasAtS={extraTimes(r)}
        />
      </div>

      <dl className={styles.params}>
        <div>
          <dt>{t.common.grind}</dt>
          <dd className="t-figure">{r.grind}</dd>
        </div>
        <div>
          <dt>{t.common.dose}</dt>
          <dd className="t-figure">{grams(r.doseG)}</dd>
        </div>
        <div>
          <dt>{t.common.yield}</dt>
          <dd className="t-figure">{grams(r.yieldG)}</dd>
        </div>
        <div>
          <dt>{t.common.time}</dt>
          <dd className="t-figure">{formatDuration(r.timeS)}</dd>
        </div>
      </dl>

      <section className={styles.summary} aria-label={t.recipe.summary}>
        <div className={styles.summaryHead}>
          <span className="t-label muted">{stepSummary(r.steps)}</span>
          <span className="t-label">
            {fill(t.common.ratio, { ratio: formatRatio(r.doseG, r.yieldG) })}
          </span>
        </div>
        {extras.length > 0 && (
          <ul className={styles.extras}>
            {extras.map((s) => (
              <li key={s.id} className={styles.extra}>
                <span className={styles.time}>
                  {s.atS !== undefined ? formatStepTime(s.atS) : ""}
                </span>
                <span className={styles.extraLabel}>
                  {s.label} <Tag />
                </span>
                {s.note && <span className={`${styles.note} t-display`}>{s.note}</span>}
              </li>
            ))}
          </ul>
        )}
      </section>

      {published && !mine && (
        // Keyed: a rating given in guided mode shows here even though the sheet stayed mounted.
        <RateRecipe key={myRating ?? 0} recipeId={r.id} initial={myRating} />
      )}

      {others.length > 0 && (
        <section className={styles.others} aria-labelledby="others">
          <h2 id="others" className="t-label muted">
            {fill(t.recipe.others, { n: others.length })}
          </h2>
          <div className={styles.tickets}>
            {others.map((o) => (
              <Ticket
                key={o.id}
                href={`/recipe/${o.id}`}
                title={recipeName(o, coffee.region)}
                meta={ticketMeta(o)}
                author={o.author}
                titleName={shared.title(o.id)}
              />
            ))}
          </div>
        </section>
      )}

      <div className={styles.actions}>
        <Shared name={shared.play(r.id)} solid>
          <PillButton
            variant="ink"
            href={`/recipe/${r.id}/play`}
            transitionTypes={FORWARD}
            prefetch
            icon={<TimerIcon />}
          >
            {t.recipe.play}
          </PillButton>
        </Shared>
        <IconButton
          label={t.recipe.write}
          size={56}
          href={`/recipe/${r.id}/edit`}
          transitionTypes={FORWARD}
          prefetch
        >
          <PencilIcon />
        </IconButton>
      </div>
      <WarmCup />
    </Screen>
  );
}
