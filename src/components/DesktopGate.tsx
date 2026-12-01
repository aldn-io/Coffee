"use client";

import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";
import { fill, t } from "@/i18n";
import { DESKTOP_QUERY, qrPath } from "@/lib/desktop";
import styles from "./DesktopGate.module.css";

function subscribe(onChange: () => void) {
  const query = matchMedia(DESKTOP_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

const isDesktop = () => matchMedia(DESKTOP_QUERY).matches;

const FEATURES = [t.desktop.dial, t.desktop.recipes, t.desktop.label];

/**
 * On a computer, the page that sends the app to a phone: what the app is, then the address of
 * the page being opened, as a QR code and as text. Drawn on the client once DESKTOP_QUERY
 * matches, so phones never get its markup; until then DesktopGate.module.css already hides the
 * app on a computer.
 */
export function DesktopGate() {
  const desktop = useSyncExternalStore(subscribe, isDesktop, () => false);
  const pathname = usePathname();
  if (!desktop) return null;

  const url = `${location.origin}${pathname}`;
  const { size, d } = qrPath(url);
  return (
    <main className={styles.gate}>
      <section className={styles.about}>
        <p className="t-label">{t.common.brand}</p>
        <h1 className={`${styles.title} t-display`}>{t.meta.description}</h1>
        <p className={styles.lead}>{fill(t.desktop.lead, { app: t.meta.appName })}</p>
        <dl className={styles.features}>
          {FEATURES.map((feature) => (
            <div key={feature.name} className={styles.feature}>
              <dt className="t-label-s muted">{feature.name}</dt>
              <dd>{feature.text}</dd>
            </div>
          ))}
        </dl>
      </section>
      <section className={styles.try}>
        <h2 className={`${styles.tryTitle} t-display`}>{t.desktop.try}</h2>
        <p className={styles.scan}>{t.desktop.scan}</p>
        <svg
          className={styles.qr}
          viewBox={`0 0 ${size} ${size}`}
          role="img"
          aria-label={fill(t.desktop.qr, { url })}
        >
          <path d={d} fill="currentColor" shapeRendering="crispEdges" />
        </svg>
        <p className={styles.address}>
          <span className="t-label-s muted">{t.desktop.address}</span>
          <span className={`${styles.url} t-label`}>{url.replace(/^https?:\/\//, "")}</span>
        </p>
      </section>
    </main>
  );
}
