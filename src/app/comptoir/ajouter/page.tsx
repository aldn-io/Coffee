import type { Metadata } from "next";
import Link from "next/link";
import { LeaderRow, StatusDot } from "@/components/Bits";
import { PillButton } from "@/components/Buttons";
import { ApplianceInViewfinder } from "@/components/illustrations";
import { CloseIcon } from "@/components/icons";
import { Screen } from "@/components/Screen";
import { Shared } from "@/components/Transitions";
import { Viewfinder } from "@/components/Viewfinder";
import { Suspense } from "react";
import { getEquipment, getIdentifiedAppliance } from "@/data/repo";
import { formatNum } from "@/lib/format";
import { BACK, shared } from "@/lib/transitions";
import styles from "./cartel.module.css";

export const metadata: Metadata = { title: "Ajouter un appareil" };

/** Le cartel: Claude identifies a photographed appliance; the result is a museum label. */
export default function AddEquipmentPage() {
  return (
    <Suspense fallback={<Screen tone="ink" />}>
      <AddEquipment />
    </Suspense>
  );
}

async function AddEquipment() {
  const [appliance, equipment] = await Promise.all([getIdentifiedAppliance(), getEquipment()]);
  const slot = formatNum(equipment.length + 1);

  return (
    <Screen tone="ink">
      <div className={styles.top}>
        <Link href="/comptoir" transitionTypes={BACK} aria-label="Fermer" className={styles.close}>
          <CloseIcon />
        </Link>
        <span className={`${styles.heading} t-label`}>NOUVEL APPAREIL</span>
        <span className={styles.spacer} />
      </div>

      <div className={styles.viewfinder}>
        <Shared name={shared.shelfSlot}>
          <Viewfinder status={<StatusDot>CLAUDE A RECONNU L’APPAREIL</StatusDot>}>
            <ApplianceInViewfinder />
          </Viewfinder>
        </Shared>
      </div>

      <article className={styles.card} aria-labelledby="cartel-name">
        <span className={styles.screw} data-pos="tl" aria-hidden="true" />
        <span className={styles.screw} data-pos="tr" aria-hidden="true" />
        <span className={styles.screw} data-pos="bl" aria-hidden="true" />
        <span className={styles.screw} data-pos="br" aria-hidden="true" />
        <p className="t-label-xs muted">
          {slot} — {appliance.type === "grinder" ? "MOULIN" : "APPAREIL"}
        </p>
        <h1 id="cartel-name" className={`${styles.name} t-display`}>
          {appliance.name}
        </h1>
        <div className={styles.rows}>
          {appliance.rows.map((r) => (
            <LeaderRow key={r.label} size="compact" label={r.label} value={r.value} />
          ))}
        </div>
      </article>

      <div className={styles.actions}>
        <PillButton variant="accent" href="/comptoir" transitionTypes={BACK}>
          Poser sur mon comptoir
        </PillButton>
        {/* P4: manual correction form */}
        <button type="button" className={styles.secondary}>
          Ce n’est pas ça ? Corriger à la main
        </button>
      </div>
    </Screen>
  );
}
