import type { ReactNode } from "react";
import styles from "./MessageScreen.module.css";
import { Screen } from "./Screen";
import { t } from "@/i18n";

/** Not-found and error pages: the app's voice, one way back. */
export function MessageScreen({
  label,
  title,
  children,
  actions,
}: {
  label: string;
  title: string;
  children: ReactNode;
  actions: ReactNode;
}) {
  return (
    <Screen>
      <div className={styles.body}>
        <p className="t-label">{t.common.brand}</p>
        <p className={`${styles.label} t-label muted`}>{label}</p>
        <h1 className={`${styles.title} t-display`}>{title}</h1>
        <div className={styles.text}>{children}</div>
        <div className={styles.actions}>{actions}</div>
      </div>
    </Screen>
  );
}
