import type { Metadata } from "next";
import { LeaderRow } from "@/components/Bits";
import { GrinderDrawing, MachineDrawing } from "@/components/illustrations";
import { PlusIcon } from "@/components/icons";
import { NavPill } from "@/components/NavPill";
import { Screen } from "@/components/Screen";
import { Shared } from "@/components/Transitions";
import { Suspense } from "react";
import { signOut } from "@/app/connexion/actions";
import { getEquipment, getProfile } from "@/data/repo";
import { requireProfile } from "@/lib/auth";
import type { Equipment } from "@/data/types";
import { TYPE_LABEL } from "@/lib/equipment";
import { formatNum } from "@/lib/format";
import { fitVar } from "@/lib/fit";
import { FORWARD, shared } from "@/lib/transitions";
import Link from "next/link";
import styles from "./comptoir.module.css";

export const metadata: Metadata = { title: "Le comptoir" };

function Drawing({ item }: { item: Equipment }) {
  const name = [item.brand, item.model].filter(Boolean).join(" ");
  if (item.type === "machine") return <MachineDrawing label={`Machine espresso ${name}`} />;
  if (item.type === "grinder") return <GrinderDrawing label={`Moulin ${name}`} />;
  return null; // P4: drawings for the other types
}

/** Le comptoir: the user's equipment on a shelf, captioned like museum pieces. */
export default function CounterPage() {
  return (
    <Suspense fallback={<Screen />}>
      <Counter />
    </Suspense>
  );
}

async function Counter() {
  await requireProfile();
  const [profile, equipment] = await Promise.all([getProfile(), getEquipment()]);
  const nextSlot = equipment.length + 1;

  return (
    <Screen>
      <header className={styles.header}>
        <p className="t-label muted">LE COMPTOIR DE</p>
        <h1 className={`${styles.name} t-display`} style={fitVar(profile.firstName)}>
          {profile.firstName}
        </h1>
        <p className={styles.stats}>
          {profile.authProvider} · {profile.coffeesCount} CAFÉS · {profile.recipesCount} PARTITIONS
        </p>
      </header>

      <div className={styles.shelfScroll}>
        <ul className={styles.shelf} aria-label="Mon matériel">
          {equipment.map((item) => (
            <li key={item.id} className={styles.piece} data-type={item.type}>
              <div className={styles.stand}>
                <Drawing item={item} />
              </div>
              <p className={styles.caption}>
                <span className="t-label-xs muted">
                  {formatNum(item.shelfSlot)} — {TYPE_LABEL[item.type]}
                </span>
                <span className={`${styles.model} t-display`}>
                  {[item.brand, item.model].filter(Boolean).join(" ")}
                </span>
              </p>
            </li>
          ))}
          <li className={styles.piece} data-type="empty">
            <div className={styles.stand}>
              <Shared name={shared.shelfSlot}>
                <Link
                  href="/comptoir/ajouter"
                  transitionTypes={FORWARD}
                  aria-label="Ajouter un équipement en photo"
                  className={styles.empty}
                >
                  <span className={styles.plus}>
                    <PlusIcon size={22} strokeWidth={2.2} />
                  </span>
                </Link>
              </Shared>
            </div>
            <p className={styles.caption}>
              <span className="t-label-xs muted">{formatNum(nextSlot)} — LIBRE</span>
              <span className={styles.hint}>Une photo, Claude l’identifie</span>
            </p>
          </li>
        </ul>
      </div>

      <div className={styles.settings}>
        <LeaderRow label="Mes partitions" value={`${profile.recipesCount} →`} href="/partitions" />
        <LeaderRow label="Unités" value={profile.units} />
        <LeaderRow label="Langue" value={profile.lang} />
        <form action={signOut}>
          <button type="submit" className={styles.signOut}>
            Se déconnecter
          </button>
        </form>
      </div>

      <NavPill active="comptoir" backdrop />
    </Screen>
  );
}
