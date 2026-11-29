"use client";

import Link from "next/link";
import { useState } from "react";
import { StatusDot } from "@/components/Bits";
import { PillButton } from "@/components/Buttons";
import { BagInViewfinder } from "@/components/illustrations";
import { CloseIcon, PlusIcon } from "@/components/icons";
import { Screen } from "@/components/Screen";
import { Shared } from "@/components/Transitions";
import { Viewfinder } from "@/components/Viewfinder";
import { fitVar, SCREEN_WIDTH } from "@/lib/fit";
import { BACK, shared } from "@/lib/transitions";
import styles from "./etiquette.module.css";

const MODES = ["CODE", "PHOTO", "MANUEL"] as const;

/** Decorative barcode bars (width, gap before) as in the mockup. */
const BARS: [number, number][] = [
  [3, 0],
  [1, 0],
  [2, 2],
  [4, 0],
  [1, 3],
  [2, 0],
  [3, 2],
  [1, 0],
  [4, 3],
  [2, 0],
  [1, 2],
  [3, 0],
  [2, 3],
  [1, 0],
  [4, 2],
  [2, 0],
];

export function Etiquette({
  region,
  origin,
  num,
  weight,
  barcode,
}: {
  region: string;
  origin: string;
  num: string;
  weight: string;
  barcode: string;
}) {
  // P4: each mode gets its own capture; P1 shows the CODE end state.
  const [mode, setMode] = useState<(typeof MODES)[number]>("CODE");

  return (
    <Screen tone="ink">
      <div className={styles.top}>
        <Link href="/" transitionTypes={BACK} aria-label="Fermer" className={styles.close}>
          <CloseIcon />
        </Link>
        <div className={`${styles.tabs} t-label`} role="tablist" aria-label="Mode d’ajout">
          {MODES.map((m) => (
            <button
              key={m}
              type="button"
              role="tab"
              aria-selected={m === mode}
              className={styles.tab}
              onClick={() => setMode(m)}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      <div className={styles.viewfinder}>
        <Shared name={shared.scanner}>
          <Viewfinder>
            <BagInViewfinder />
          </Viewfinder>
        </Shared>
      </div>

      <div className={styles.printer}>
        {/* The label feeds out from under the slot bar; the paper window clips it. */}
        <div className={styles.paper}>
          <article className={styles.label} aria-label={`Étiquette : ${region}`}>
            <StatusDot>TROUVÉ DANS LE REGISTRE</StatusDot>
            <div className={styles.labelMain}>
              <div>
                <h1
                  className={`${styles.name} t-display`}
                  style={fitVar(region, { width: `${SCREEN_WIDTH} - 150px` })}
                >
                  {region}
                </h1>
                <p className={styles.origin}>{origin}</p>
              </div>
              <p className={styles.numWeight}>
                N° {num}
                <br />
                {weight}
              </p>
            </div>
            <div className={styles.bars} aria-hidden="true">
              {BARS.map(([w, gap], i) => (
                <span key={i} style={{ width: w, marginLeft: gap }} />
              ))}
            </div>
            <p className={styles.code}>{barcode}</p>
            <svg
              aria-hidden="true"
              className={styles.tear}
              width="330"
              height="10"
              viewBox="0 0 330 10"
              preserveAspectRatio="none"
            >
              <path
                d="M0 0h330v0L319 10 308 0 297 10 286 0 275 10 264 0 253 10 242 0 231 10 220 0 209 10 198 0 187 10 176 0 165 10 154 0 143 10 132 0 121 10 110 0 99 10 88 0 77 10 66 0 55 10 44 0 33 10 22 0 11 10 0 0z"
                fill="var(--paper-raised)"
              />
            </svg>
          </article>
        </div>
        <div className={styles.slot} aria-hidden="true" />
      </div>

      <div className={styles.actions}>
        <PillButton variant="accent" href="/" transitionTypes={BACK} icon={<PlusIcon />}>
          Ranger dans ma caféothèque
        </PillButton>
        <button type="button" className={styles.secondary} onClick={() => setMode("PHOTO")}>
          Pas le bon café ? Prendre le paquet en photo
        </button>
      </div>
    </Screen>
  );
}
