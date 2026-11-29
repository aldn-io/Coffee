/**
 * Recipe helpers shared by the sheet, the tickets and the guided mode.
 */
import type { Recipe, RecipeStep } from "@/data/types";
import { formatDuration } from "./format";

/** « 5 ÉTAPES · 1 EXTRA » */
export function stepSummary(steps: RecipeStep[]): string {
  const n = steps.length;
  const extras = steps.filter((s) => s.extra).length;
  const parts = [`${n} ÉTAPE${n > 1 ? "S" : ""}`];
  if (extras > 0) parts.push(`${extras} EXTRA${extras > 1 ? "S" : ""}`);
  return parts.join(" · ");
}

/** Ticket line: « 18 → 40 g · 30 s », or « 18 → 36 g · lait » for milk drinks. */
export function ticketMeta(r: Recipe): string {
  return `${r.doseG} → ${r.yieldG} g · ${r.withMilk ? "lait" : formatDuration(r.timeS)}`;
}

export function extrasOf(r: Recipe): RecipeStep[] {
  return r.steps.filter((s) => s.extra);
}

/** Times of extras with a precise time, for the extraction curve. */
export function extraTimes(r: Recipe): number[] {
  return r.steps.filter((s) => s.extra && s.atS !== undefined).map((s) => s.atS as number);
}

/** Display name of a recipe: its title, or the coffee's region for the default one. */
export function recipeName(r: Recipe, region: string): string {
  return r.title ?? region;
}
