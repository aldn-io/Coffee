"use client";

import { useState, useTransition } from "react";
import { Marks } from "@/components/Rating";
import type { ErrorKey } from "@/i18n";
import { t } from "@/i18n";
import { settle } from "@/lib/capture/settle";
import { rateRecipe } from "./actions";
import styles from "./recipe.module.css";

/** The sheet's marks: someone else's published recipe, rated in one tap, changed at will. */
export function RateRecipe({ recipeId, initial }: { recipeId: string; initial: number | null }) {
  const [stars, setStars] = useState(initial);
  // A rating saved elsewhere (guided mode's, which lands after the sheet is shown) wins.
  const [saved, setSaved] = useState(initial);
  if (initial !== saved) {
    setSaved(initial);
    setStars(initial);
  }
  const [error, setError] = useState<ErrorKey | undefined>();
  const [pending, startTransition] = useTransition();

  function rate(n: number) {
    const before = stars;
    setStars(n);
    setError(undefined);
    startTransition(async () => {
      const res = await settle(rateRecipe(recipeId, n), { error: "ratingNotSaved" });
      if (res.error) {
        setStars(before);
        setError(res.error);
      }
    });
  }

  return (
    <section className={styles.rate}>
      <Marks
        legend={stars === null ? t.rating.rate : t.rating.yours}
        value={stars}
        onChange={rate}
        disabled={pending}
      />
      {error && (
        <p className={styles.error} role="alert">
          {t.errors[error]}
        </p>
      )}
    </section>
  );
}
