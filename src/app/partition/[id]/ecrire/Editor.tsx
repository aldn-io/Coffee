"use client";

import { useActionState, useState } from "react";
import { Chip } from "@/components/Bits";
import { BackLink, PillButton } from "@/components/Buttons";
import { ArrowLeftIcon } from "@/components/icons";
import { Screen } from "@/components/Screen";
import { formatRatio } from "@/lib/format";
import {
  initialStaff,
  staffToSteps,
  type StaffItem,
  type StaffParams as Params,
} from "@/lib/staff";
import { publishRecipe } from "./actions";
import styles from "./editor.module.css";
import { Staff } from "./Staff";

const FIELDS: { key: keyof Params; label: string; unit: string }[] = [
  { key: "grind", label: "MOUTURE", unit: "" },
  { key: "dose", label: "DOSE", unit: " g" },
  { key: "out", label: "SORTIE", unit: " g" },
  { key: "time", label: "TEMPS", unit: " s" },
];

function Stepper({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (delta: number) => void;
}) {
  const lower = label.toLowerCase();
  return (
    <div className={styles.stepper} role="group" aria-label={lower}>
      <span className="t-label-xs muted">{label}</span>
      <div className={styles.stepperRow}>
        <button type="button" aria-label={`Diminuer ${lower}`} onClick={() => onChange(-1)}>
          −
        </button>
        <output className="t-figure" aria-live="polite">
          {value}
        </output>
        <button type="button" aria-label={`Augmenter ${lower}`} onClick={() => onChange(1)}>
          +
        </button>
      </div>
    </div>
  );
}

export function Editor({
  sourceId,
  backHref,
  coffeeName,
  gear,
  signature,
  initial,
}: {
  /** Recipe the editor started from: the new one is for the same coffee. */
  sourceId: string;
  backHref: string;
  coffeeName: string;
  gear: string;
  signature: string;
  initial: Params;
}) {
  const [p, setP] = useState(initial);
  const [items, setItems] = useState<StaffItem[]>(initialStaff);
  const [state, publish, publishing] = useActionState(publishRecipe, {});
  const change = (key: keyof Params) => (delta: number) =>
    setP((prev) => ({ ...prev, [key]: Math.max(0, prev[key] + delta) }));

  return (
    <Screen>
      <div className={styles.top}>
        <BackLink href={backHref} icon={<ArrowLeftIcon />}>
          ANNULER
        </BackLink>
        <h1 className="t-label muted">NOUVELLE PARTITION</h1>
      </div>

      <form className={styles.form} action={publish}>
        <input type="hidden" name="source" value={sourceId} />
        <input type="hidden" name="params" value={JSON.stringify(p)} />
        <input type="hidden" name="steps" value={JSON.stringify(staffToSteps(items, p))} />
        <div className={styles.titleBlock}>
          <label htmlFor="titre" className="t-label-s muted">
            TITRE
          </label>
          <input
            id="titre"
            name="titre"
            placeholder="Sans titre…"
            className={`${styles.title} t-display`}
          />
          <div className={styles.chips}>
            <Chip variant="ink">POUR {coffeeName}</Chip>
            {gear && <Chip variant="outline">{gear}</Chip>}
          </div>
        </div>

        <div className={styles.grid}>
          {FIELDS.map((f) => (
            <Stepper
              key={f.key}
              label={f.label}
              value={`${p[f.key]}${f.unit}`}
              onChange={change(f.key)}
            />
          ))}
        </div>

        <section className={styles.staff} aria-labelledby="portee">
          <h2 id="portee" className="t-label-s muted">
            LA PORTÉE
          </h2>
          <Staff params={p} items={items} setItems={setItems} />
          <p className={styles.ratio}>RATIO {formatRatio(p.dose, p.out)}</p>
        </section>

        <div className={styles.publish}>
          {state.error && (
            <p className={styles.error} role="alert">
              {state.error}
            </p>
          )}
          <PillButton variant="ink" type="submit" disabled={publishing}>
            {publishing ? "Publication…" : "Publier pour tout le monde"}
          </PillButton>
          <p className={`${styles.signed} t-label-s muted`}>SIGNÉE {signature}</p>
        </div>
      </form>
    </Screen>
  );
}
