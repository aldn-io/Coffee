import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { icons } from "@/components/icons";
import styles from "./tokens.module.css";

export const metadata: Metadata = { title: "Tokens — Ma caféothèque" };

const colours = [
  { name: "paper", hex: "#E9E3D8", use: "Fond d'écran" },
  { name: "paper-raised", hex: "#F6F1E8", use: "Tickets, étiquettes, pilule" },
  { name: "ink", hex: "#191512", use: "Texte, cadran, fente" },
  { name: "ink-raised", hex: "#2A2520", use: "Viseur sur fond encre" },
  { name: "muted", hex: "#6A6057", use: "Texte secondaire sur papier" },
  { name: "ink-soft", hex: "#4A423B", use: "Notes sur papier" },
  { name: "on-ink-muted", hex: "#A99E91", use: "Libellés sur encre" },
  { name: "on-ink-soft", hex: "#C9BFB2", use: "Repères d'étape sur encre" },
  { name: "on-ink-note", hex: "#D9D0C3", use: "Notes sur encre" },
  { name: "rule", hex: "#CFC7BA", use: "Séparateurs" },
  { name: "accent", hex: "#F2542D", use: "Boutons, pointeur, EXTRA" },
  { name: "danger-text", hex: "#B23A17", use: "Se déconnecter" },
  { name: "coffee", hex: "#3E1E0C", use: "Café" },
  { name: "crema", hex: "#C98848", use: "Crema" },
  { name: "chocolate", hex: "#3B2314", use: "Chocolat" },
  { name: "glaze", hex: "#E8492A", use: "Émail de la tasse" },
];

const serifSizes = [104, 84, 80, 60, 52, 38, 21, 19];

export default function TokensPage() {
  if (process.env.NODE_ENV === "production") notFound();

  return (
    <main className={styles.page}>
      <p className={styles.label}>MA CAFÉOTHÈQUE · TOKENS</p>

      <section aria-labelledby="t-type" className={styles.section}>
        <h2 id="t-type" className={styles.label}>
          INSTRUMENT SERIF, ITALIQUE
        </h2>
        {serifSizes.map((size) => (
          <p
            key={size}
            className={styles.serif}
            style={{ fontSize: size }}
            data-testid={`serif-${size}`}
          >
            Guji <span className={styles.sizeTag}>{size}</span>
          </p>
        ))}
      </section>

      <section aria-labelledby="t-mono" className={styles.section}>
        <h2 id="t-mono" className={styles.label}>
          JETBRAINS MONO
        </h2>
        <div className={styles.figures}>
          <div>
            <div className={styles.figure}>18 g</div>
            <div className={styles.label}>DOSE</div>
          </div>
          <div>
            <div className={styles.figure}>36 g</div>
            <div className={styles.label}>SORTIE</div>
          </div>
          <div>
            <div className={styles.figure}>28 s</div>
            <div className={styles.label}>TEMPS</div>
          </div>
        </div>
        <p className={styles.label}>ÉTHIOPIE · N° 01 · RATIO 1:2,0</p>
      </section>

      <section aria-labelledby="t-inter" className={styles.section}>
        <h2 id="t-inter" className={styles.label}>
          INTER
        </h2>
        <p className={styles.body16}>Moudre 18 g à la mouture 14 (16 px)</p>
        <p className={styles.body15}>Lancer le shot, la machine fait la préinfusion (15 px)</p>
        <p className={styles.body14}>[Torréfacteur] · torréfaction claire (14 px, muted)</p>
      </section>

      <section aria-labelledby="t-buttons" className={styles.section}>
        <h2 id="t-buttons" className={styles.label}>
          BOUTONS
        </h2>
        <button type="button" className={`${styles.button} ${styles.accent}`}>
          <icons.PlusIcon /> Ranger dans ma caféothèque
        </button>
        <div className={styles.row}>
          <button type="button" className={`${styles.button} ${styles.ink}`}>
            <icons.TimerIcon /> Jouer la partition
          </button>
          <button type="button" className={styles.round} aria-label="Écrire ma partition">
            <icons.PencilIcon />
          </button>
        </div>
        <div className={styles.row}>
          <span className={styles.tag}>EXTRA</span>
          <span className={styles.chipInk}>POUR GUJI</span>
          <span className={styles.chipOutline}>BAMBINO PLUS · DF54 V4</span>
        </div>
      </section>

      <section aria-labelledby="t-icons" className={styles.section}>
        <h2 id="t-icons" className={styles.label}>
          ICÔNES
        </h2>
        <ul className={styles.icons}>
          {Object.entries(icons).map(([name, IconComponent]) => (
            <li key={name}>
              <IconComponent />
              <span>{name.replace("Icon", "")}</span>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="t-colours" className={styles.section}>
        <h2 id="t-colours" className={styles.label}>
          COULEURS
        </h2>
        <ul className={styles.swatches}>
          {colours.map((c) => (
            <li key={c.name}>
              <span className={styles.swatch} style={{ background: `var(--${c.name})` }} />
              <span className={styles.swatchName}>--{c.name}</span>
              <span className={styles.swatchHex}>{c.hex}</span>
              <span className={styles.swatchUse}>{c.use}</span>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="t-ink" className={`${styles.section} ${styles.onInk}`}>
        <h2 id="t-ink" className={styles.labelOnInk}>
          SUR ENCRE
        </h2>
        <p className={styles.stepMeta}>03 · 0:00</p>
        <p className={styles.serif} style={{ fontSize: 38 }}>
          Lancer le shot
        </p>
        <p className={styles.noteOnInk}>La Bambino Plus fait la préinfusion toute seule.</p>
      </section>
    </main>
  );
}
