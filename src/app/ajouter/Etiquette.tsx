"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { StatusDot } from "@/components/Bits";
import { PillButton } from "@/components/Buttons";
import { CameraScanner } from "@/components/capture/CameraScanner";
import { PhotoButton } from "@/components/capture/PhotoButton";
import { BagInViewfinder } from "@/components/illustrations";
import { CloseIcon, PlusIcon } from "@/components/icons";
import { Screen } from "@/components/Screen";
import { Shared } from "@/components/Transitions";
import { Viewfinder } from "@/components/Viewfinder";
import { ROASTS, type CoffeeDraft } from "@/lib/capture/schemas";
import { NO_ANSWER, settle } from "@/lib/capture/settle";
import { fitVar, SCREEN_WIDTH } from "@/lib/fit";
import { DROP, shared } from "@/lib/transitions";
import { addCoffee, readBagPhoto, scanCode } from "./actions";
import styles from "./etiquette.module.css";

const MODES = ["CODE", "PHOTO", "MANUEL"] as const;
type Mode = (typeof MODES)[number];

/** Decorative barcode bars (width, gap before) as in the mockup. */
const BARS: [number, number][] = [
  [3, 0],
  [1, 0],
  [2, 2],
  [4, 0],
  [1, 3],
  [2, 0],
  [3, 2],
  [1, 0],
  [4, 3],
  [2, 0],
  [1, 2],
  [3, 0],
  [2, 3],
  [1, 0],
  [4, 2],
  [2, 0],
];

const EMPTY: CoffeeDraft = {
  coffeeId: null,
  region: "",
  country: "",
  roaster: "",
  roast: null,
  process: null,
  weightG: null,
  barcode: null,
  source: "manual",
};

const STATUS: Record<CoffeeDraft["source"], string> = {
  registry: "TROUVÉ DANS LE REGISTRE",
  photo: "LU SUR LE PAQUET",
  manual: "SAISI À LA MAIN",
};

/** L'étiquette: scan, photograph or type a coffee; it prints as a label, then goes on the dial. */
export function Etiquette({ nextNum }: { nextNum: string }) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("CODE");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [found, setFound] = useState<CoffeeDraft | null>(null);
  const [form, setForm] = useState<CoffeeDraft>(EMPTY);
  const [printKey, setPrintKey] = useState(0);
  const [typing, setTyping] = useState(false);
  const [lastCode, setLastCode] = useState<string | null>(null);
  const [cameraOff, setCameraOff] = useState(false);
  const [saving, startSaving] = useTransition();

  // In MANUEL the label is the form, live; elsewhere it is what was found.
  const formComplete = Boolean(form.region.trim() && form.country.trim());
  const label = mode === "MANUEL" ? (formComplete ? form : null) : found;

  function print(draft: CoffeeDraft) {
    setFound(draft);
    setPrintKey((k) => k + 1);
    setError(null);
  }

  function complete(draft: CoffeeDraft, message: string) {
    setForm({ ...draft, source: draft.source });
    setMode("MANUEL");
    setError(message);
  }

  async function onCode(code: string) {
    if (busy || code === lastCode) return;
    setLastCode(code);
    setTyping(false);
    setBusy("RECHERCHE DANS LE REGISTRE…");
    setError(null);
    const r = await settle(scanCode(code), { ok: false, error: NO_ANSWER });
    setBusy(null);
    if (!r.ok) return setError(r.error);
    if (r.value.complete) print(r.value.draft);
    else complete(r.value.draft, "Le registre ne dit pas tout : complète ce qui manque.");
  }

  async function onPhoto(dataUrl: string) {
    setBusy("CLAUDE LIT LE PAQUET…");
    setError(null);
    setFound(null);
    const r = await settle(readBagPhoto(dataUrl, lastCode), { ok: false, error: NO_ANSWER });
    setBusy(null);
    if (!r.ok) {
      setError(r.error);
      if (r.fallback === "manual") setForm((f) => ({ ...f, barcode: lastCode }));
      return;
    }
    if (r.value.complete) print(r.value.draft);
    else complete(r.value.draft, "Claude n’a pas tout lu : complète ce qui manque.");
  }

  function switchMode(m: Mode) {
    setMode(m);
    setError(null);
    setTyping(false);
    if (m === "MANUEL" && found) setForm({ ...found, source: "manual", coffeeId: null });
  }

  function store() {
    if (!label) return;
    startSaving(async () => {
      const r = await settle(addCoffee(label), { error: NO_ANSWER });
      if (r.error) return setError(r.error);
      router.push("/");
    });
  }

  const vfStatus =
    busy ??
    (mode === "CODE"
      ? cameraOff
        ? "CAMÉRA INDISPONIBLE"
        : "VISE LE CODE-BARRES"
      : mode === "PHOTO"
        ? "PHOTOGRAPHIE LA FACE DU PAQUET"
        : "DÉCRIS TON CAFÉ");

  return (
    <Screen tone="ink">
      <div className={styles.top}>
        <Link href="/" transitionTypes={DROP} aria-label="Fermer" className={styles.close}>
          <CloseIcon />
        </Link>
        <div className={`${styles.tabs} t-label`} role="group" aria-label="Mode d’ajout">
          {MODES.map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={m === mode}
              className={styles.tab}
              onClick={() => switchMode(m)}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      <div className={styles.viewfinder}>
        <Shared name={shared.scanner}>
          <Viewfinder>
            {mode === "CODE" && (
              <CameraScanner
                onCode={onCode}
                paused={Boolean(busy)}
                fallback={<BagInViewfinder />}
                onUnavailable={() => setCameraOff(true)}
              />
            )}
            {mode === "PHOTO" && <BagInViewfinder />}
            {mode === "MANUEL" && (
              <form className={styles.form} onSubmit={(e) => e.preventDefault()}>
                <Field label="ORIGINE" wide>
                  <input
                    value={form.region}
                    onChange={(e) => setForm({ ...form, region: e.target.value })}
                    placeholder="Guji, Huila…"
                    maxLength={60}
                    required
                  />
                </Field>
                <Field label="PAYS">
                  <input
                    value={form.country}
                    onChange={(e) => setForm({ ...form, country: e.target.value })}
                    placeholder="Éthiopie"
                    maxLength={60}
                    required
                  />
                </Field>
                <Field label="POIDS (G)">
                  <input
                    value={form.weightG ?? ""}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        weightG: Number(e.target.value.replace(/\D/g, "")) || null,
                      })
                    }
                    inputMode="numeric"
                    placeholder="250"
                  />
                </Field>
                <Field label="TORRÉFACTEUR" wide>
                  <input
                    value={form.roaster}
                    onChange={(e) => setForm({ ...form, roaster: e.target.value })}
                    maxLength={80}
                  />
                </Field>
                <Field label="TORRÉFACTION" wide>
                  <select
                    value={form.roast ?? ""}
                    onChange={(e) =>
                      setForm({ ...form, roast: (e.target.value || null) as CoffeeDraft["roast"] })
                    }
                  >
                    <option value="">—</option>
                    {ROASTS.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </Field>
              </form>
            )}
            {mode !== "MANUEL" && (
              <div className={styles.vfBar}>
                <StatusDot>{vfStatus}</StatusDot>
                {mode === "CODE" && !typing && (
                  <button type="button" className={styles.vfLink} onClick={() => setTyping(true)}>
                    SAISIR LE CODE
                  </button>
                )}
              </div>
            )}
            {mode === "CODE" && typing && (
              <form
                className={styles.typeCode}
                onSubmit={(e) => {
                  e.preventDefault();
                  const code = String(new FormData(e.currentTarget).get("code") ?? "");
                  setLastCode(null);
                  onCode(code.replace(/\D/g, ""));
                }}
              >
                <label htmlFor="code" className="t-label-s">
                  CODE-BARRES
                </label>
                <input
                  id="code"
                  name="code"
                  inputMode="numeric"
                  autoComplete="off"
                  autoFocus
                  placeholder="13 chiffres"
                  maxLength={14}
                />
                <button type="submit">OK</button>
              </form>
            )}
          </Viewfinder>
        </Shared>
      </div>

      <div className={styles.printer}>
        {/* The label feeds out from under the slot bar; the paper window clips it. */}
        <div className={styles.paper}>
          {label ? (
            // Prints when it appears (found, or the manual form first complete); typing after
            // that updates it in place, and « Corriger à la main » keeps the printed label.
            <article
              key={printKey}
              className={styles.label}
              aria-label={`Étiquette : ${label.region}`}
            >
              <StatusDot>{STATUS[label.source]}</StatusDot>
              <div className={styles.labelMain}>
                <div>
                  <h1
                    className={`${styles.name} t-display`}
                    style={fitVar(label.region, { width: `${SCREEN_WIDTH} - 150px` })}
                  >
                    {label.region}
                  </h1>
                  <p className={styles.origin}>
                    {[label.country, label.roaster || "torréfacteur inconnu"].join(" · ")}
                  </p>
                </div>
                <p className={styles.numWeight}>
                  N° {nextNum}
                  <br />
                  {label.weightG ? `${label.weightG} g` : ""}
                </p>
              </div>
              <div className={styles.bars} aria-hidden="true">
                {BARS.map(([w, gap], i) => (
                  <span key={i} style={{ width: w, marginLeft: gap }} />
                ))}
              </div>
              <p className={styles.code}>{label.barcode ?? "SANS CODE-BARRES"}</p>
              <svg
                aria-hidden="true"
                className={styles.tear}
                width="330"
                height="10"
                viewBox="0 0 330 10"
                preserveAspectRatio="none"
              >
                <path
                  d="M0 0h330v0L319 10 308 0 297 10 286 0 275 10 264 0 253 10 242 0 231 10 220 0 209 10 198 0 187 10 176 0 165 10 154 0 143 10 132 0 121 10 110 0 99 10 88 0 77 10 66 0 55 10 44 0 33 10 22 0 11 10 0 0z"
                  fill="var(--paper-raised)"
                />
              </svg>
            </article>
          ) : (
            <>
              <h1 className="visually-hidden">Ajouter un café</h1>
              <p className={styles.waiting}>
                {mode === "MANUEL"
                  ? "L’étiquette s’imprime dès que l’origine et le pays sont remplis."
                  : "L’étiquette sortira ici."}
              </p>
            </>
          )}
        </div>
        <div className={styles.slot} aria-hidden="true" />
      </div>

      <div className={styles.actions}>
        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}
        {mode === "PHOTO" && !label ? (
          <PhotoButton onPhoto={onPhoto} onError={setError} disabled={Boolean(busy)}>
            Prendre le paquet en photo
          </PhotoButton>
        ) : (
          <PillButton
            variant="accent"
            icon={<PlusIcon />}
            onClick={store}
            disabled={!label || saving || Boolean(busy)}
          >
            {saving ? "Rangement…" : "Ranger dans ma caféothèque"}
          </PillButton>
        )}
        {mode === "CODE" && (
          <button type="button" className={styles.secondary} onClick={() => switchMode("PHOTO")}>
            Pas le bon café ? Prendre le paquet en photo
          </button>
        )}
        {mode === "PHOTO" && (
          <button type="button" className={styles.secondary} onClick={() => switchMode("MANUEL")}>
            {label ? "Ce n’est pas ça ? Corriger à la main" : "Pas de photo ? Saisir à la main"}
          </button>
        )}
        {mode === "MANUEL" && (
          <button type="button" className={styles.secondary} onClick={() => switchMode("CODE")}>
            Scanner le code-barres plutôt
          </button>
        )}
      </div>
    </Screen>
  );
}

function Field({
  label,
  wide,
  children,
}: {
  label: string;
  wide?: boolean;
  children: React.ReactElement;
}) {
  return (
    <label className={styles.field} data-wide={wide || undefined}>
      <span className="t-label-xs">{label}</span>
      {children}
    </label>
  );
}
