"use client";

import Link from "next/link";
import { useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent } from "react";
import { IconButton } from "@/components/Buttons";
import { ArrowRightIcon, ChevronLeftIcon, ChevronRightIcon } from "@/components/icons";
import { NavPill } from "@/components/NavPill";
import { Screen } from "@/components/Screen";
import { Shared } from "@/components/Transitions";
import type { GrindScale, Roast } from "@/data/types";
import {
  dialRotation,
  grindAt,
  markerAngle,
  nearestIndex,
  rotationBounds,
  ticks,
} from "@/lib/dial";
import { formatDuration, formatNum } from "@/lib/format";
import { fitVar } from "@/lib/fit";
import { FORWARD, shared } from "@/lib/transitions";
import styles from "./Cadran.module.css";

/** Pixels of horizontal movement before a press becomes a drag (so taps still pick markers). */
const DRAG_THRESHOLD = 6;
/** Degrees of dial rotation per pixel dragged. */
const DEG_PER_PX = 0.35;

export interface DialCoffee {
  id: string;
  num: number;
  shortCode: string;
  country: string;
  region: string;
  roaster: string;
  roast: Roast;
  recipeId: string;
  grind: number;
  doseG: number;
  yieldG: number;
  timeS: number;
}

type CadranProps = {
  items: DialCoffee[];
  initialId: string;
  scale: GrindScale;
  initial: string;
};

export function Cadran(props: CadranProps) {
  return props.items.length ? <CadranDial {...props} /> : <EmptyCadran initial={props.initial} />;
}

/** No coffee yet (not in the mockup): the dial waits for a first bag. */
function EmptyCadran({ initial }: { initial: string }) {
  return (
    <Screen fit="fixed">
      <header className={styles.header}>
        <span className="t-label">MA CAFÉOTHÈQUE</span>
        <Link
          href="/comptoir"
          transitionTypes={FORWARD}
          aria-label="Mon comptoir"
          className={`${styles.avatar} t-display`}
        >
          {initial}
        </Link>
      </header>
      <section className={styles.info}>
        <p className="t-label muted">AUCUN CAFÉ</p>
        <h1 className={`${styles.region} t-display`} style={fitVar("Vide")}>
          Vide
        </h1>
        <p className={styles.roaster}>
          Scanne un paquet : il s’ajoute au cadran avec sa première partition.
        </p>
      </section>
      <div className={styles.dialZone} style={{ viewTransitionName: "dial" }}>
        <div className={styles.dial} data-dragging={false} aria-hidden="true" />
      </div>
      <NavPill active="cadran" />
    </Screen>
  );
}

function CadranDial({ items, initialId, scale, initial }: CadranProps) {
  const [index, setIndex] = useState(() =>
    Math.max(
      0,
      items.findIndex((c) => c.id === initialId),
    ),
  );
  /** Rotation while the user turns the dial by hand; null when at rest. */
  const [dragRotation, setDragRotation] = useState<number | null>(null);
  const drag = useRef<{ x: number; start: number; id: number; moved: boolean } | null>(null);
  const markerRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const c = items[index];
  const n = items.length;
  const dialTicks = ticks(scale);
  const grinds = items.map((m) => m.grind);
  const restRotation = dialRotation(c.grind, scale);
  const rotation = dragRotation ?? restRotation;

  function select(k: number, focusMarker = false) {
    const next = (k + n) % n;
    setIndex(next);
    if (focusMarker) markerRefs.current[next]?.focus();
  }

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const inMarker = (e.target as HTMLElement).dataset.marker !== undefined;
    const keys: Record<string, number> = {
      ArrowLeft: index - 1,
      ArrowRight: index + 1,
      Home: 0,
      End: n - 1,
    };
    if (e.key in keys) {
      e.preventDefault();
      select(keys[e.key], inMarker);
    }
  }

  // Turning by hand: a horizontal drag rotates the dial, release snaps to the nearest coffee.
  function onPointerDown(e: PointerEvent<HTMLDivElement>) {
    drag.current = { x: e.clientX, start: restRotation, id: e.pointerId, moved: false };
  }
  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.x;
    if (!d.moved && Math.abs(dx) < DRAG_THRESHOLD) return;
    if (!d.moved) {
      d.moved = true;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    const { min, max } = rotationBounds(grinds, scale);
    setDragRotation(Math.max(min, Math.min(max, d.start + dx * DEG_PER_PX)));
  }
  function onPointerUp(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    if (d.moved && dragRotation !== null) select(nearestIndex(dragRotation, grinds, scale));
    setDragRotation(null);
    // Keep `moved` until the click that follows a drag has been swallowed.
    setTimeout(() => (drag.current = null), 0);
  }
  function onClickCapture(e: MouseEvent) {
    if (drag.current?.moved) {
      e.stopPropagation();
      e.preventDefault();
    }
  }

  return (
    <Screen fit="fixed">
      <header className={styles.header}>
        <span className="t-label">MA CAFÉOTHÈQUE</span>
        <Link
          href="/comptoir"
          transitionTypes={FORWARD}
          aria-label="Mon comptoir"
          className={`${styles.avatar} t-display`}
        >
          {initial}
        </Link>
      </header>

      <section className={styles.info} aria-live="polite">
        <p className="t-label muted">
          {c.country.toUpperCase()} · N° {formatNum(c.num)}
        </p>
        <Shared name={shared.title(c.recipeId)}>
          <h1 className={`${styles.region} t-display`} style={fitVar(c.region)}>
            {c.region}
          </h1>
        </Shared>
        <p className={styles.roaster}>
          {c.roaster} · torréfaction {c.roast}
        </p>
        <dl className={styles.params}>
          <div>
            <dt className={styles.paramLabel}>DOSE</dt>
            <dd className="t-figure">{c.doseG} g</dd>
          </div>
          <div>
            <dt className={styles.paramLabel}>SORTIE</dt>
            <dd className="t-figure">{c.yieldG} g</dd>
          </div>
          <div>
            <dt className={styles.paramLabel}>TEMPS</dt>
            <dd className="t-figure">{formatDuration(c.timeS)}</dd>
          </div>
        </dl>
        <Link
          href={`/partition/${c.recipeId}`}
          transitionTypes={FORWARD}
          prefetch
          className={styles.read}
        >
          Lire la partition
          <ArrowRightIcon />
        </Link>
      </section>

      <div
        className={styles.dialZone}
        // Named inline: CSS Modules would hash the ident. Sinks on exit (transitions.css).
        style={{ viewTransitionName: "dial" }}
        role="group"
        aria-label="Cadran du moulin : flèches gauche et droite pour changer de café"
        onKeyDown={onKeyDown}
      >
        <div className={styles.readout} aria-hidden="true">
          <span className="t-label-s muted">MOUTURE</span>
          <span className={`${styles.readoutValue} t-figure`}>
            {dragRotation === null ? c.grind : grindAt(dragRotation, scale)}
          </span>
          <svg width="18" height="14" viewBox="0 0 18 14" className={styles.pointer}>
            <path d="M0 0h18L9 14z" fill="var(--accent)" />
          </svg>
        </div>

        <div className={styles.prev}>
          <IconButton label="Café précédent" onClick={() => select(index - 1)}>
            <ChevronLeftIcon />
          </IconButton>
        </div>
        <div className={styles.next}>
          <IconButton label="Café suivant" onClick={() => select(index + 1)}>
            <ChevronRightIcon />
          </IconButton>
        </div>

        <div
          className={styles.dial}
          data-dragging={dragRotation !== null}
          style={{ transform: `rotate(${rotation}deg)` }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onClickCapture={onClickCapture}
        >
          {dialTicks.map((t) => (
            <div
              key={t.value}
              className={styles.tick}
              data-major={t.major}
              style={{ transform: `rotate(${t.deg}deg)` }}
            >
              {t.major && <span className={styles.tickNumber}>{t.value}</span>}
            </div>
          ))}
          {items.map((m, k) => (
            <div
              key={m.id}
              className={styles.marker}
              style={{ transform: `rotate(${markerAngle(m.grind, scale)}deg)` }}
            >
              <button
                type="button"
                ref={(el) => {
                  markerRefs.current[k] = el;
                }}
                data-marker=""
                aria-label={`${m.shortCode}, choisir ${m.region}`}
                aria-pressed={k === index}
                tabIndex={k === index ? 0 : -1}
                className={`${styles.markerButton} t-figure`}
                onClick={() => select(k)}
              >
                {m.shortCode}
              </button>
            </div>
          ))}
        </div>
      </div>

      <NavPill active="cadran" />
    </Screen>
  );
}
