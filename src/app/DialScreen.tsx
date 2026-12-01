"use client";

import Link from "next/link";
import { useRef, useState, type KeyboardEvent, type MouseEvent } from "react";
import { IconButton } from "@/components/Buttons";
import {
  ArrowRightIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronUpIcon,
} from "@/components/icons";
import { Screen } from "@/components/Screen";
import { Shared } from "@/components/Transitions";
import type { Roast } from "@/data/types";
import {
  detent,
  dialOrder,
  dialRotation,
  indexAt,
  markerAngle,
  nearPointer,
  rimTicks,
  rotationBounds,
} from "@/lib/dial";
import { formatDuration, formatNum, grams } from "@/lib/format";
import { fill, LANGUAGE_TAG, t } from "@/i18n";
import { fitVar } from "@/lib/fit";
import { ADD_COFFEE, haptic, useSurfaceDrag, type Turn } from "@/lib/lift";
import { FORWARD, shared } from "@/lib/transitions";
import styles from "./DialScreen.module.css";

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

export type DialScreenProps = {
  items: DialCoffee[];
  initialId: string;
  initial: string;
};

export function DialScreen(props: DialScreenProps) {
  return props.items.length ? (
    <DialWithCoffees {...props} />
  ) : (
    <EmptyDial initial={props.initial} />
  );
}

/** No coffee yet (not in the mockup): the dial waits for a first bag. */
function EmptyDial({ initial }: { initial: string }) {
  const { latched, zone, go } = useSurfaceDrag({ direction: "up" });
  return (
    <Screen fit="fixed" bare>
      <Header initial={initial} />
      <section className={styles.info}>
        <p className="t-label muted">{t.dial.emptyLabel}</p>
        <h1 className={`${styles.region} t-display`} style={fitVar(t.dial.emptyTitle)}>
          {t.dial.emptyTitle}
        </h1>
        <p className={styles.roaster}>{t.dial.emptyHint}</p>
      </section>
      <div className={styles.dialZone} style={{ viewTransitionName: "dial" }} {...zone}>
        <div className={styles.dial} data-dragging={false} aria-hidden="true" />
        <LiftHint latched={latched} onClick={go} />
      </div>
    </Screen>
  );
}

/** Brand line, and the avatar that opens the profile. */
function Header({ initial }: { initial: string }) {
  return (
    <header className={styles.header}>
      <span className="t-label">{t.common.brand}</span>
      <Link
        href="/profile"
        transitionTypes={FORWARD}
        aria-label={t.dial.openProfile}
        className={`${styles.avatar} t-display`}
      >
        {initial}
      </Link>
    </header>
  );
}

/** "Swipe up to add", under the dial. Also a link: a tap, the keyboard or a screen reader lifts
 * (and without the page around it, it simply opens /add). */
function LiftHint({
  latched,
  onClick,
}: {
  latched: boolean;
  onClick: (e: MouseEvent<HTMLAnchorElement>) => void;
}) {
  return (
    <Link
      href={ADD_COFFEE}
      draggable={false}
      className={styles.hint}
      data-latched={latched || undefined}
      data-view-focus
      onClick={onClick}
    >
      <ChevronUpIcon />
      <span className="t-label-s">{latched ? t.dial.release : t.dial.swipeUp}</span>
    </Link>
  );
}

function DialWithCoffees({ items, initialId, initial }: DialScreenProps) {
  // One stop per coffee, in grind order (lib/dial.ts).
  const ordered = dialOrder(items);
  const [index, setIndex] = useState(() =>
    Math.max(
      0,
      ordered.findIndex((c) => c.id === initialId),
    ),
  );
  /** Rotation while the user turns the dial by hand; null when at rest. */
  const [dragRotation, setDragRotation] = useState<number | null>(null);
  const markerRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const c = ordered[index];
  const n = ordered.length;
  const dialTicks = rimTicks(ordered.map((m) => m.grind));
  const restRotation = dialRotation(index);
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

  // Turning by hand: a sideways drag turns the dial in notches, one coffee per notch (a tick
  // as each one passes the pointer); letting go settles on the coffee under the pointer.
  // (An upward drag on the same zone lifts the dial instead: lib/lift.ts.)
  const turnFrom = useRef({ rotation: 0, dx: 0 });
  const turned = (dx: number) => {
    const { min, max } = rotationBounds(n);
    return Math.max(min, Math.min(max, turnFrom.current.rotation + dx * DEG_PER_PX));
  };
  const turn: Turn = {
    begin() {
      turnFrom.current = { rotation: restRotation, dx: 0 };
    },
    move(dx) {
      turnFrom.current.dx = dx;
      const raw = turned(dx);
      setDragRotation(detent(raw));
      const under = indexAt(raw, n);
      if (under !== index) {
        haptic(4);
        setIndex(under);
      }
    },
    end() {
      select(indexAt(turned(turnFrom.current.dx), n));
      setDragRotation(null);
    },
  };
  const { latched, zone, go } = useSurfaceDrag({ direction: "up", turn });

  return (
    <Screen fit="fixed" bare>
      <Header initial={initial} />

      <section className={styles.info} aria-live="polite">
        <p className="t-label muted">
          {fill(t.common.originNumber, {
            country: c.country.toLocaleUpperCase(LANGUAGE_TAG),
            num: formatNum(c.num),
          })}
        </p>
        <Shared name={shared.title(c.recipeId)}>
          <h1 className={`${styles.region} t-display`} style={fitVar(c.region)}>
            {c.region}
          </h1>
        </Shared>
        <p className={styles.roaster}>
          {fill(t.dial.roasterRoast, { roaster: c.roaster, roast: t.roast[c.roast] })}
        </p>
        <dl className={styles.params}>
          <div>
            <dt className={styles.paramLabel}>{t.common.dose}</dt>
            <dd className="t-figure">{grams(c.doseG)}</dd>
          </div>
          <div>
            <dt className={styles.paramLabel}>{t.common.yield}</dt>
            <dd className="t-figure">{grams(c.yieldG)}</dd>
          </div>
          <div>
            <dt className={styles.paramLabel}>{t.common.time}</dt>
            <dd className="t-figure">{formatDuration(c.timeS)}</dd>
          </div>
        </dl>
        <Link
          href={`/recipe/${c.recipeId}`}
          transitionTypes={FORWARD}
          prefetch
          className={styles.read}
        >
          {t.dial.readRecipe}
          <ArrowRightIcon />
        </Link>
      </section>

      <div
        className={styles.dialZone}
        // Named inline: CSS Modules would hash the ident. Moves on exit (transitions.css).
        style={{ viewTransitionName: "dial" }}
        role="group"
        aria-label={t.dial.group}
        onKeyDown={onKeyDown}
        {...zone}
      >
        <div className={styles.readout} aria-hidden="true">
          <span className="t-label-s muted">{t.common.grind}</span>
          <span className={`${styles.readoutValue} t-figure`}>{c.grind}</span>
          <svg width="18" height="14" viewBox="0 0 18 14" className={styles.pointer}>
            <path d="M0 0h18L9 14z" fill="var(--accent)" />
          </svg>
        </div>

        <div className={styles.prev}>
          <IconButton label={t.dial.previous} onClick={() => select(index - 1)}>
            <ChevronLeftIcon />
          </IconButton>
        </div>
        <div className={styles.next}>
          <IconButton label={t.dial.next} onClick={() => select(index + 1)}>
            <ChevronRightIcon />
          </IconButton>
        </div>

        <div
          className={styles.dial}
          data-dragging={dragRotation !== null}
          style={{ transform: `rotate(${rotation}deg)` }}
        >
          {dialTicks
            .filter((tick) => nearPointer(tick.deg, rotation))
            .map((tick) => (
              <div
                key={tick.deg}
                className={styles.tick}
                data-major={tick.major}
                style={{ transform: `rotate(${tick.deg}deg)` }}
              >
                {tick.label !== undefined && (
                  <span className={styles.tickNumber}>{tick.label}</span>
                )}
              </div>
            ))}
          {ordered.map((m, k) =>
            !nearPointer(markerAngle(k), rotation) ? null : (
              <div
                key={m.id}
                className={styles.marker}
                style={{ transform: `rotate(${markerAngle(k)}deg)` }}
              >
                <button
                  type="button"
                  ref={(el) => {
                    markerRefs.current[k] = el;
                  }}
                  data-marker=""
                  aria-label={fill(t.dial.marker, { code: m.shortCode, region: m.region })}
                  aria-pressed={k === index}
                  tabIndex={k === index ? 0 : -1}
                  className={`${styles.markerButton} t-figure`}
                  onClick={() => select(k)}
                >
                  {m.shortCode}
                </button>
              </div>
            ),
          )}
        </div>
        <LiftHint latched={latched} onClick={go} />
      </div>
    </Screen>
  );
}
