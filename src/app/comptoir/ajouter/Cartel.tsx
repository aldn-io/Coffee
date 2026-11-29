"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { LeaderRow, StatusDot } from "@/components/Bits";
import { PillButton } from "@/components/Buttons";
import { PhotoButton } from "@/components/capture/PhotoButton";
import { ApplianceInViewfinder } from "@/components/illustrations";
import { CloseIcon } from "@/components/icons";
import { Screen } from "@/components/Screen";
import { Shared } from "@/components/Transitions";
import { Viewfinder } from "@/components/Viewfinder";
import type { EquipmentType } from "@/data/types";
import type { ApplianceDraft } from "@/lib/capture/schemas";
import { NO_ANSWER, settle } from "@/lib/capture/settle";
import { formatScale, TYPE_LABEL } from "@/lib/equipment";
import { BACK, shared } from "@/lib/transitions";
import { addEquipment, identifyPhoto } from "./actions";
import styles from "./cartel.module.css";

const TYPES: EquipmentType[] = ["machine", "grinder", "scale", "kettle", "other"];

const EMPTY: ApplianceDraft = {
  type: "grinder",
  brand: null,
  model: "",
  kind: null,
  usage: null,
  grindScale: null,
  source: "manual",
};

type Phase = "idle" | "busy" | "found" | "manual";

/** Le cartel: photo → Claude names the appliance → a museum label → onto the shelf. */
export function Cartel({ slot }: { slot: string }) {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>("idle");
  const [draft, setDraft] = useState<ApplianceDraft>(EMPTY);
  const [photo, setPhoto] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, startSaving] = useTransition();

  async function onPhoto(dataUrl: string) {
    setPhoto(dataUrl);
    setPhase("busy");
    setError(null);
    const r = await settle(identifyPhoto(dataUrl), { ok: false, error: NO_ANSWER });
    if (r.ok) {
      setDraft(r.value);
      setPhase("found");
    } else {
      setError(r.error);
      setPhase(r.fallback === "manual" ? "manual" : "idle");
    }
  }

  function correct() {
    setDraft((d) => ({ ...d, source: "manual" }));
    setPhase("manual");
    setError(null);
  }

  function place() {
    startSaving(async () => {
      const r = await settle(addEquipment(draft), { error: NO_ANSWER });
      if (r.error) return setError(r.error);
      router.push("/comptoir");
    });
  }

  const status = {
    idle: "PHOTOGRAPHIE L’APPAREIL",
    busy: "CLAUDE REGARDE…",
    found: "CLAUDE A RECONNU L’APPAREIL",
    manual: "SAISI À LA MAIN",
  }[phase];

  const name = [draft.brand, draft.model].filter(Boolean).join(" ");
  const canPlace = (phase === "found" || phase === "manual") && draft.model.trim().length > 0;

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
          <Viewfinder status={<StatusDot>{status}</StatusDot>}>
            {photo && (
              // A local data URL: next/image would add nothing here.
              // eslint-disable-next-line @next/next/no-img-element
              <img src={photo} alt="" className={styles.photo} />
            )}
            <ApplianceInViewfinder />
          </Viewfinder>
        </Shared>
      </div>

      {(phase === "idle" || phase === "busy") && (
        <h1 className="visually-hidden">Ajouter un appareil</h1>
      )}
      {(phase === "found" || phase === "manual") && (
        <article className={styles.card} aria-labelledby="cartel-name">
          <span className={styles.screw} data-pos="tl" aria-hidden="true" />
          <span className={styles.screw} data-pos="tr" aria-hidden="true" />
          <span className={styles.screw} data-pos="bl" aria-hidden="true" />
          <span className={styles.screw} data-pos="br" aria-hidden="true" />
          <p className="t-label-xs muted">
            {slot} — {TYPE_LABEL[draft.type]}
          </p>

          {phase === "found" ? (
            <>
              <h1 id="cartel-name" className={`${styles.name} t-display`}>
                {name}
              </h1>
              <div className={styles.rows}>
                <LeaderRow size="compact" label="Type" value={draft.kind ?? "—"} />
                <LeaderRow size="compact" label="Usage" value={draft.usage ?? "—"} />
                {draft.type === "grinder" && (
                  <LeaderRow
                    size="compact"
                    label="Graduation"
                    value={formatScale(draft.grindScale)}
                  />
                )}
              </div>
            </>
          ) : (
            <form className={styles.form} onSubmit={(e) => e.preventDefault()}>
              <h1 id="cartel-name" className="visually-hidden">
                Corriger l’appareil
              </h1>
              <label className={styles.field}>
                <span>Type</span>
                <select
                  value={draft.type}
                  onChange={(e) => {
                    const type = e.target.value as EquipmentType;
                    setDraft({
                      ...draft,
                      type,
                      grindScale: type === "grinder" ? draft.grindScale : null,
                    });
                  }}
                >
                  {TYPES.map((t) => (
                    <option key={t} value={t}>
                      {TYPE_LABEL[t].toLowerCase()}
                    </option>
                  ))}
                </select>
              </label>
              <label className={styles.field}>
                <span>Marque</span>
                <input
                  value={draft.brand ?? ""}
                  onChange={(e) => setDraft({ ...draft, brand: e.target.value || null })}
                  maxLength={40}
                />
              </label>
              <label className={styles.field}>
                <span>Modèle</span>
                <input
                  value={draft.model}
                  onChange={(e) => setDraft({ ...draft, model: e.target.value })}
                  maxLength={80}
                  required
                />
              </label>
              {draft.type === "grinder" && (
                <fieldset className={styles.scale}>
                  <legend>Graduation du cadran</legend>
                  {(
                    [
                      ["min", "De"],
                      ["max", "à"],
                      ["majorEvery", "repères tous les"],
                    ] as const
                  ).map(([key, label]) => (
                    <label key={key}>
                      <span>{label}</span>
                      <input
                        inputMode="decimal"
                        value={draft.grindScale?.[key] ?? ""}
                        onChange={(e) => {
                          const n = Number(e.target.value.replace(",", "."));
                          const base = draft.grindScale ?? { min: 0, max: 30, majorEvery: 5 };
                          setDraft({
                            ...draft,
                            grindScale: { ...base, [key]: Number.isFinite(n) ? n : 0 },
                          });
                        }}
                      />
                    </label>
                  ))}
                </fieldset>
              )}
            </form>
          )}
        </article>
      )}

      <div className={styles.actions}>
        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}
        {phase === "idle" || phase === "busy" ? (
          <PhotoButton onPhoto={onPhoto} onError={setError} disabled={phase === "busy"}>
            {phase === "busy" ? "Claude regarde…" : "Prendre l’appareil en photo"}
          </PhotoButton>
        ) : (
          <PillButton variant="accent" onClick={place} disabled={!canPlace || saving}>
            {saving ? "Installation…" : "Poser sur mon comptoir"}
          </PillButton>
        )}
        {phase === "found" && (
          <button type="button" className={styles.secondary} onClick={correct}>
            Ce n’est pas ça ? Corriger à la main
          </button>
        )}
        {(phase === "idle" || phase === "busy") && (
          <button type="button" className={styles.secondary} onClick={correct}>
            Pas de photo ? Saisir à la main
          </button>
        )}
      </div>
    </Screen>
  );
}
