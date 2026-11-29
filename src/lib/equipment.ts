import type { EquipmentType, GrindScale } from "@/data/types";

/** Caption words on Le comptoir and Le cartel (« 02 — MOULIN »). */
export const TYPE_LABEL: Record<EquipmentType, string> = {
  machine: "MACHINE",
  grinder: "MOULIN",
  scale: "BALANCE",
  kettle: "BOUILLOIRE",
  other: "APPAREIL",
};

/** Graduation row: « 0–50, repères tous les 10 ». */
export function formatScale(s: GrindScale | null | undefined): string {
  if (!s) return "à régler";
  return `${s.min}–${s.max}, repères tous les ${s.majorEvery}`;
}
