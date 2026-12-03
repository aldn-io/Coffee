"use client";

import { useActionState, useState } from "react";
import { Chip } from "@/components/Bits";
import { BackLink, PillButton } from "@/components/Buttons";
import { ArrowLeftIcon } from "@/components/icons";
import { Screen } from "@/components/Screen";
import { directed } from "@/lib/directed";
import { formatRatio, grams } from "@/lib/format";
import {
  initialStaff,
  staffToSteps,
  type StaffItem,
  type StaffParams as Params,
} from "@/lib/staff";
import { publishRecipe, type PublishState } from "./actions";
import styles from "./editor.module.css";
import { Staff } from "./Staff";
import { fill, LANGUAGE_TAG, t } from "@/i18n";
import { FORWARD } from "@/lib/transitions";

const FIELDS: { key: keyof Params; label: string; show: (v: number) => string }[] = [
  { key: "grind", label: t.common.grind, show: String },
  { key: "dose", label: t.common.dose, show: grams },
  { key: "out", label: t.common.yield, show: grams },
  { key: "time", label: t.common.time, show: (v) => fill(t.units.seconds, { value: v }) },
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
  const lower = label.toLocaleLowerCase(LANGUAGE_TAG);
  return (
    <div className={styles.stepper} role="group" aria-label={lower}>
      <span className="t-label-xs muted">{label}</span>
      <div className={styles.stepperRow}>
        <button
          type="button"
          aria-label={fill(t.edit.decrease, { field: lower })}
          onClick={() => onChange(-1)}
        >
          −
        </button>
        <output className="t-figure" aria-live="polite">
          {value}
        </output>
        <button
          type="button"
          aria-label={fill(t.edit.increase, { field: lower })}
          onClick={() => onChange(1)}
        >
          +
        </button>
      </div>
    </div>
  );
}

export function Editor({
  coffeeId,
  backHref,
  coffeeName,
  gear,
  signature,
  initial,
}: {
  /** The coffee the new recipe is for. */
  coffeeId: string;
  backHref: string;
  coffeeName: string;
  gear: string;
  signature: string;
  initial: Params;
}) {
  const [p, setP] = useState(initial);
  const [items, setItems] = useState<StaffItem[]>(initialStaff);
  // Published, the action redirects to the new sheet, which slides in.
  const [state, publish, publishing] = useActionState(
    (prev: PublishState, form: FormData) =>
      directed(FORWARD, () => publishRecipe(prev, form), prev),
    {},
  );
  const change = (key: keyof Params) => (delta: number) =>
    setP((prev) => ({ ...prev, [key]: Math.max(0, prev[key] + delta) }));

  return (
    <Screen>
      <div className={styles.top}>
        <BackLink href={backHref} icon={<ArrowLeftIcon />}>
          {t.edit.cancel}
        </BackLink>
        <h1 className="t-label muted">{t.edit.heading}</h1>
      </div>

      <form className={styles.form} action={publish}>
        <input type="hidden" name="coffee" value={coffeeId} />
        <input type="hidden" name="params" value={JSON.stringify(p)} />
        <input type="hidden" name="steps" value={JSON.stringify(staffToSteps(items, p))} />
        <div className={styles.titleBlock}>
          <label htmlFor="title" className="t-label-s muted">
            {t.edit.titleLabel}
          </label>
          <input
            id="title"
            name="title"
            placeholder={t.edit.titlePlaceholder}
            className={`${styles.title} t-display`}
          />
          <div className={styles.chips}>
            <Chip variant="ink">{fill(t.edit.for, { coffee: coffeeName })}</Chip>
            {gear && <Chip variant="outline">{gear}</Chip>}
          </div>
        </div>

        <div className={styles.grid}>
          {FIELDS.map((f) => (
            <Stepper
              key={f.key}
              label={f.label}
              value={f.show(p[f.key])}
              onChange={change(f.key)}
            />
          ))}
        </div>

        <section className={styles.staff} aria-labelledby="staff">
          <h2 id="staff" className="t-label-s muted">
            {t.edit.staff}
          </h2>
          <Staff params={p} items={items} setItems={setItems} />
          <p className={styles.ratio}>
            {fill(t.common.ratio, { ratio: formatRatio(p.dose, p.out) })}
          </p>
        </section>

        <div className={styles.publish}>
          {state.error && (
            <p className={styles.error} role="alert">
              {t.errors[state.error]}
            </p>
          )}
          <PillButton variant="ink" type="submit" disabled={publishing}>
            {publishing ? t.edit.publishing : t.edit.publish}
          </PillButton>
          <p className={`${styles.signed} t-label-s muted`}>
            {fill(t.edit.signed, { name: signature })}
          </p>
        </div>
      </form>
    </Screen>
  );
}
