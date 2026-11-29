"use client";

import { useActionState } from "react";
import { PillButton } from "@/components/Buttons";
import { Screen } from "@/components/Screen";
import { sendCode, signInWithSso, verifyCode, type SignInState } from "./actions";
import styles from "./connexion.module.css";

export function SignInForm({
  next,
  error,
  ssoLabel,
  localMailbox,
}: {
  next: string;
  error?: string;
  ssoLabel: string | null;
  /** Set when running against a local Supabase: where the e-mails really go. */
  localMailbox: string | null;
}) {
  const [emailState, sendAction, sending] = useActionState<SignInState, FormData>(sendCode, {
    step: "email",
    email: "",
    next,
    error,
  });
  const [codeState, codeAction, verifying] = useActionState<SignInState, FormData>(
    verifyCode,
    emailState,
  );
  const onCodeStep = emailState.step === "code";
  const state = onCodeStep ? { ...emailState, error: codeState.error } : emailState;

  return (
    <Screen>
      <div className={styles.body}>
        <p className="t-label">MA CAFÉOTHÈQUE</p>

        {!onCodeStep ? (
          <>
            <h1 className={`${styles.title} t-display`}>Bonjour</h1>
            <p className={styles.lead}>
              Reçois un lien et un code par e-mail pour entrer dans ta caféothèque.
            </p>
            <form action={sendAction} className={styles.form}>
              <input type="hidden" name="next" value={next} />
              <label htmlFor="email" className="t-label-s muted">
                E-MAIL
              </label>
              <input
                id="email"
                name="email"
                type="email"
                inputMode="email"
                autoComplete="email"
                required
                defaultValue={emailState.email}
                placeholder="prenom@exemple.fr"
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
                <PillButton variant="ink" type="submit" disabled={sending}>
                  {sending ? "Envoi…" : "Recevoir un lien"}
                </PillButton>
              </div>
            </form>
            {ssoLabel && (
              <form action={signInWithSso} className={styles.sso}>
                <input type="hidden" name="next" value={next} />
                <PillButton variant="outline" type="submit">
                  Continuer avec {ssoLabel}
                </PillButton>
              </form>
            )}
          </>
        ) : (
          <>
            <h1 className={`${styles.title} t-display`}>Ta boîte mail</h1>
            <p className={styles.lead}>
              Un lien et un code sont partis vers <strong>{emailState.email}</strong>. Ouvre le
              lien, ou saisis le code ici.
            </p>
            {localMailbox && (
              <p className={styles.devNote}>
                En local, aucun e-mail ne part vraiment : il arrive dans{" "}
                <a href={localMailbox} target="_blank" rel="noreferrer">
                  la boîte de test
                </a>
                .
              </p>
            )}
            <form action={codeAction} className={styles.form}>
              <input type="hidden" name="email" value={emailState.email} />
              <input type="hidden" name="next" value={next} />
              <label htmlFor="code" className="t-label-s muted">
                CODE À SIX CHIFFRES
              </label>
              <input
                id="code"
                name="code"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9 ]*"
                maxLength={7}
                required
                autoFocus
                className={`${styles.field} ${styles.code}`}
                aria-invalid={Boolean(state.error) || undefined}
                aria-describedby={state.error ? "erreur" : undefined}
              />
              {state.error && (
                <p id="erreur" className={styles.error} role="alert">
                  {state.error}
                </p>
              )}
              <div className={styles.actions}>
                <PillButton variant="ink" type="submit" disabled={verifying}>
                  {verifying ? "Vérification…" : "Entrer"}
                </PillButton>
              </div>
            </form>
            <form action={sendAction} className={styles.again}>
              <input type="hidden" name="email" value={emailState.email} />
              <input type="hidden" name="next" value={next} />
              <button type="submit" className={styles.link} disabled={sending}>
                Renvoyer un e-mail
              </button>
            </form>
          </>
        )}
      </div>
    </Screen>
  );
}
