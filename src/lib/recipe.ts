/**
 * Recipe helpers shared by the sheet, the tickets and the guided mode.
 */
import type { Recipe, RecipeStep } from "@/data/types";
import { fill, plural, t } from "@/i18n";
import { formatDuration } from "./format";

/** Step count and extras count: "5 STEPS · 1 EXTRA". */
export function stepSummary(steps: RecipeStep[]): string {
  const n = steps.length;
  const extras = steps.filter((s) => s.extra).length;
  const parts = [plural(t.recipe.steps, n)];
  if (extras > 0) parts.push(plural(t.recipe.extras, extras));
  return parts.join(" · ");
}

/** Ticket line: dose → yield and the time, or "milk" for milk drinks. */
export function ticketMeta(r: Recipe): string {
  const detail = r.withMilk ? t.recipe.milk : formatDuration(r.timeS);
  return fill(t.recipe.ticket, { dose: r.doseG, yield: r.yieldG, detail });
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
