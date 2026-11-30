import Link from "next/link";
import { CounterIcon, DialIcon, ScanIcon } from "./icons";
import { BACK, FORWARD, LIFT, shared } from "@/lib/transitions";
import styles from "./NavPill.module.css";
import { Shared } from "./Transitions";

/** Bottom navigation on Le cadran and Le comptoir. The active item is an ink circle. */
export function NavPill({
  active,
  backdrop = false,
}: {
  active: "cadran" | "comptoir";
  /** Paper fade behind the pill, for scrolling screens whose content passes under it. */
  backdrop?: boolean;
}) {
  return (
    <>
      {backdrop && <div className={styles.backdrop} aria-hidden="true" />}
      <nav
        className={styles.pill}
        // Named inline: CSS Modules would hash the ident. Stays put during transitions.
        style={{ viewTransitionName: "nav-pill" }}
        aria-label="Navigation principale"
      >
        <Link
          href="/"
          transitionTypes={BACK}
          aria-label="Le cadran, mes cafés"
          aria-current={active === "cadran" ? "page" : undefined}
          className={styles.item}
          data-active={active === "cadran"}
        >
          <DialIcon />
        </Link>
        <Shared name={shared.scanner}>
          <Link
            href="/ajouter"
            // From Le cadran the dial lifts away and leaves the black page behind.
            transitionTypes={active === "cadran" ? LIFT : FORWARD}
            aria-label="Scanner un café"
            className={styles.scan}
          >
            <ScanIcon />
          </Link>
        </Shared>
        <Link
          href="/comptoir"
          transitionTypes={FORWARD}
          aria-label="Mon comptoir, matériel"
          aria-current={active === "comptoir" ? "page" : undefined}
          className={styles.item}
          data-active={active === "comptoir"}
        >
          <CounterIcon />
        </Link>
      </nav>
    </>
  );
}
