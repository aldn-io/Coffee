"use client";

import { useActionState } from "react";
import { PillButton } from "@/components/Buttons";
import { Screen } from "@/components/Screen";
import { directed } from "@/lib/directed";
import { FORWARD } from "@/lib/transitions";
import styles from "../sign-in/sign-in.module.css";
import { saveFirstName, type WelcomeState } from "./actions";
import { t } from "@/i18n";

export function WelcomeForm({ current }: { current: string }) {
  // Saved, the action redirects to the dial, which slides in.
  const [state, action, saving] = useActionState<WelcomeState, FormData>(
    (prev, form) => directed(FORWARD, () => saveFirstName(prev, form), prev),
    {},
  );

  return (
    <Screen>
      <div className={styles.body}>
        <p className="t-label">{t.common.brand}</p>
        <h1 className={`${styles.title} t-display`}>{t.welcome.heading}</h1>
        <p className={styles.lead}>{t.welcome.lead}</p>
        <form action={action} className={styles.form}>
          <label htmlFor="first-name" className="t-label-s muted">
            {t.welcome.firstName}
          </label>
          <input
            id="first-name"
            name="firstName"
            autoComplete="given-name"
            required
            maxLength={40}
            defaultValue={current}
            className={styles.field}
            aria-invalid={Boolean(state.error) || undefined}
            aria-describedby={state.error ? "form-error" : undefined}
          />
          {state.error && (
            <p id="form-error" className={styles.error} role="alert">
              {t.errors[state.error]}
            </p>
          )}
          <div className={styles.actions}>
            <PillButton variant="ink" type="submit" disabled={saving}>
              {t.welcome.open}
            </PillButton>
          </div>
        </form>
      </div>
    </Screen>
  );
}
