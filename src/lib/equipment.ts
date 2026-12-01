import type { EquipmentType, GrindScale } from "@/data/types";
import { fill, t } from "@/i18n";

/** Caption word for an appliance type, on the counter and the equipment card ("02 — GRINDER"). */
export const TYPE_LABEL: Record<EquipmentType, string> = t.equipment.types;

/** Graduation row: "0–50, marks every 10". */
export function formatScale(s: GrindScale | null | undefined): string {
  if (!s) return t.equipment.scaleUnset;
  return fill(t.equipment.scale, { min: s.min, max: s.max, every: s.majorEvery });
}
