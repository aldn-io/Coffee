"use client";

import { useActionState, useEffect } from "react";
import { PillButton } from "@/components/Buttons";
import { Screen } from "@/components/Screen";
import styles from "../connexion/connexion.module.css";
import { saveFirstName, type WelcomeState } from "./actions";

export function WelcomeForm({ current }: { current: string }) {
  const [state, action, saving] = useActionState<WelcomeState, FormData>(saveFirstName, {});

  // Full page load: the client router may still hold « / » as a redirect to this page.
  useEffect(() => {
    if (state.saved) window.location.replace("/");
  }, [state.saved]);

  return (
    <Screen>
      <div className={styles.body}>
        <p className="t-label">MA CAFÉOTHÈQUE</p>
        <h1 className={`${styles.title} t-display`}>Bienvenue</h1>
        <p className={styles.lead}>
          Ton prénom signe tes partitions et s’affiche sur ton comptoir.
        </p>
        <form action={action} className={styles.form}>
          <label htmlFor="prenom" className="t-label-s muted">
            PRÉNOM
          </label>
          <input
            id="prenom"
            name="prenom"
            autoComplete="given-name"
            required
            maxLength={40}
            defaultValue={current}
            className={styles.field}
            aria-invalid={Boolean(state.error) || undefined}
            aria-describedby={state.error ? "erreur" : undefined}
          />
          {state.error && (
            <p id="erreur" className={styles.error} role="alert">
              {state.error}
            </p>
          )}
          <div className={styles.actions}>
            <PillButton variant="ink" type="submit" disabled={saving || state.saved}>
              Ouvrir ma caféothèque
            </PillButton>
          </div>
        </form>
      </div>
    </Screen>
  );
}
