import type { ReactNode } from "react";
import styles from "./Viewfinder.module.css";

/**
 * Camera frame on the capture screens (ink-raised, radius 24).
 * Without `height` it fills its parent, so the page can give it whatever room is left.
 */
export function Viewfinder({
  height,
  children,
  status,
}: {
  height?: number;
  children: ReactNode;
  status?: ReactNode;
}) {
  return (
    <div className={styles.frame} data-fill={height === undefined || undefined} style={{ height }}>
      {children}
      {status && <div className={styles.status}>{status}</div>}
    </div>
  );
}
