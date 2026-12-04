"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { t } from "@/i18n";
import styles from "./Confirm.module.css";

/** Asks inline before something that cannot be undone. */
export function Confirm({
  label,
  question,
  confirm,
  action,
  pending,
  error,
  children,
}: {
  label: string;
  question: string;
  confirm: string;
  action: (form: FormData) => void;
  pending: boolean;
  error?: string;
  children?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const confirmRef = useRef<HTMLButtonElement>(null);
  const askRef = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);

  useEffect(() => {
    if (open) confirmRef.current?.focus();
    else if (wasOpen.current) askRef.current?.focus();
    wasOpen.current = open;
  }, [open]);

  if (!open) {
    return (
      <button ref={askRef} type="button" className={styles.ask} onClick={() => setOpen(true)}>
        {label}
      </button>
    );
  }
  return (
    <form action={action} className={styles.box} aria-labelledby={id}>
      {children}
      <p id={id} className={styles.question}>
        {question}
      </p>
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      <div className={styles.row}>
        <button ref={confirmRef} type="submit" className={styles.confirm} disabled={pending}>
          {confirm}
        </button>
        <button type="button" className={styles.cancel} onClick={() => setOpen(false)}>
          {t.common.cancel}
        </button>
      </div>
    </form>
  );
}
