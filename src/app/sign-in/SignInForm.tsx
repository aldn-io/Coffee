"use client";

import { useActionState } from "react";
import { PillButton } from "@/components/Buttons";
import { Screen } from "@/components/Screen";
import { directed } from "@/lib/directed";
import { FORWARD } from "@/lib/transitions";
import { sendCode, signInWithSso, verifyCode, type SignInState } from "./actions";
import styles from "./sign-in.module.css";
import { around, fill, t, type ErrorKey } from "@/i18n";

export function SignInForm({
  next,
  error,
  ssoLabel,
  localMailbox,
}: {
  next: string;
  error?: ErrorKey;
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
  // A right code redirects into the app, which slides in.
  const [codeState, codeAction, verifying] = useActionState<SignInState, FormData>(
    (prev, form) => directed(FORWARD, () => verifyCode(prev, form), prev),
    emailState,
  );
  const onCodeStep = emailState.step === "code";
  const state = onCodeStep ? { ...emailState, error: codeState.error } : emailState;

  return (
    <Screen>
      <div className={styles.body}>
        <p className="t-label">{t.common.brand}</p>

        {!onCodeStep ? (
          <>
            <h1 className={`${styles.title} t-display`}>{t.signIn.hello}</h1>
            <p className={styles.lead}>{t.signIn.lead}</p>
            <form action={sendAction} className={styles.form}>
              <input type="hidden" name="next" value={next} />
              <label htmlFor="email" className="t-label-s muted">
                {t.signIn.email}
              </label>
              <input
                id="email"
                name="email"
                type="email"
                inputMode="email"
                autoComplete="email"
                required
                defaultValue={emailState.email}
                placeholder={t.signIn.emailPlaceholder}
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
                <PillButton variant="ink" type="submit" disabled={sending}>
                  {sending ? t.signIn.sending : t.signIn.send}
                </PillButton>
              </div>
            </form>
            {ssoLabel && (
              <form action={signInWithSso} className={styles.sso}>
                <input type="hidden" name="next" value={next} />
                <PillButton variant="outline" type="submit">
                  {fill(t.signIn.sso, { provider: ssoLabel })}
                </PillButton>
              </form>
            )}
          </>
        ) : (
          <>
            <h1 className={`${styles.title} t-display`}>{t.signIn.mailbox}</h1>
            <p className={styles.lead}>
              {around(t.signIn.sent, "email", <strong>{emailState.email}</strong>)}
            </p>
            {localMailbox && (
              <p className={styles.devNote}>
                {around(
                  t.signIn.localMailbox,
                  "link",
                  <a href={localMailbox} target="_blank" rel="noreferrer">
                    {t.signIn.localMailboxLink}
                  </a>,
                )}
              </p>
            )}
            <form action={codeAction} className={styles.form}>
              <input type="hidden" name="email" value={emailState.email} />
              <input type="hidden" name="next" value={next} />
              <label htmlFor="code" className="t-label-s muted">
                {t.signIn.code}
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
                aria-describedby={state.error ? "form-error" : undefined}
              />
              {state.error && (
                <p id="form-error" className={styles.error} role="alert">
                  {t.errors[state.error]}
                </p>
              )}
              <div className={styles.actions}>
                <PillButton variant="ink" type="submit" disabled={verifying}>
                  {verifying ? t.signIn.verifying : t.signIn.enter}
                </PillButton>
              </div>
            </form>
            <form action={sendAction} className={styles.again}>
              <input type="hidden" name="email" value={emailState.email} />
              <input type="hidden" name="next" value={next} />
              <button type="submit" className={styles.link} disabled={sending}>
                {t.signIn.resend}
              </button>
            </form>
          </>
        )}
      </div>
    </Screen>
  );
}
