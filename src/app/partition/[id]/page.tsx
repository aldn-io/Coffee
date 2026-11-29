import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Tag, Ticket } from "@/components/Bits";
import { BackLink, IconButton, PillButton } from "@/components/Buttons";
import { ExtractionCurve } from "@/components/ExtractionCurve";
import { ArrowLeftIcon, PencilIcon, TimerIcon } from "@/components/icons";
import { Screen } from "@/components/Screen";
import { Shared } from "@/components/Transitions";
import { getRecipe, getRecipeIds } from "@/data/repo";
import { formatDuration, formatNum, formatRatio, formatStepTime } from "@/lib/format";
import { fitVar } from "@/lib/fit";
import { FORWARD, shared } from "@/lib/transitions";
import { extraTimes, extrasOf, recipeName, stepSummary, ticketMeta } from "@/lib/recipe";
import styles from "./partition.module.css";

export async function generateStaticParams() {
  return (await getRecipeIds()).map((id) => ({ id }));
}

export async function generateMetadata({
  params,
}: PageProps<"/partition/[id]">): Promise<Metadata> {
  const data = await getRecipe((await params).id);
  return {
    title: data ? `${recipeName(data.recipe, data.coffee.region)} — La partition` : "La partition",
  };
}

/** La partition: the recipe sheet. Compact summary; full steps live in guided mode. */
export default function PartitionPage({ params }: PageProps<"/partition/[id]">) {
  return (
    <Suspense fallback={<Screen />}>
      <Sheet params={params} />
    </Suspense>
  );
}

async function Sheet({ params }: { params: PageProps<"/partition/[id]">["params"] }) {
  const data = await getRecipe((await params).id);
  if (!data) notFound();
  const { recipe: r, coffee, others } = data;
  const extras = extrasOf(r);

  return (
    <Screen>
      <div className={styles.top}>
        <BackLink href="/" icon={<ArrowLeftIcon />}>
          CADRAN
        </BackLink>
        <span className="t-label muted">PARTITION N° {formatNum(r.num)}</span>
      </div>

      <header className={styles.header}>
        <p className="t-label muted">
          {coffee.country.toUpperCase()} · {coffee.roaster.toUpperCase()}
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
          Écrite par {r.author} · {r.machine} · {r.grinder}
        </p>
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
          <dt>MOUTURE</dt>
          <dd className="t-figure">{r.grind}</dd>
        </div>
        <div>
          <dt>DOSE</dt>
          <dd className="t-figure">{r.doseG} g</dd>
        </div>
        <div>
          <dt>SORTIE</dt>
          <dd className="t-figure">{r.yieldG} g</dd>
        </div>
        <div>
          <dt>TEMPS</dt>
          <dd className="t-figure">{formatDuration(r.timeS)}</dd>
        </div>
      </dl>

      <section className={styles.summary} aria-label="Résumé de la partition">
        <div className={styles.summaryHead}>
          <span className="t-label muted">{stepSummary(r.steps)}</span>
          <span className="t-label">RATIO {formatRatio(r.doseG, r.yieldG)}</span>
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

      {others.length > 0 && (
        <section className={styles.others} aria-labelledby="autres">
          <h2 id="autres" className="t-label muted">
            AUTRES PARTITIONS · {others.length}
          </h2>
          <div className={styles.tickets}>
            {others.map((o) => (
              <Ticket
                key={o.id}
                href={`/partition/${o.id}`}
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
        <Shared name={shared.play(r.id)}>
          <PillButton
            variant="ink"
            href={`/partition/${r.id}/jouer`}
            transitionTypes={FORWARD}
            prefetch
            icon={<TimerIcon />}
          >
            Jouer la partition
          </PillButton>
        </Shared>
        <IconButton
          label="Écrire ma partition"
          size={56}
          href={`/partition/${r.id}/ecrire`}
          transitionTypes={FORWARD}
        >
          <PencilIcon />
        </IconButton>
      </div>
    </Screen>
  );
}
