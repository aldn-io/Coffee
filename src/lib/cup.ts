/**
 * Jouer la partition: what the cup shows at each step, and how it moves there.
 *
 * Generalises the handoff table: fill follows the step's place in the recipe, extras add an
 * object. Steps before the shot start leave the cup empty; from the shot start to the last step
 * the fill rises 14 % → 90 %, crema follows, steam comes in on the last steps, and chocolate
 * (when an extra drops it in) melts during extraction. A step's explicit `cup` always wins.
 */
import type { CupState, RecipeStep } from "@/data/types";

const FILL_START = 14;
const FILL_END = 90;

/** Index of the step that starts the extraction: first non-extra step timed at 0 s. */
export function shotStartIndex(steps: RecipeStep[]): number {
  const atZero = steps.findIndex((s) => !s.extra && s.atS === 0);
  if (atZero >= 0) return atZero;
  const timed = steps.findIndex((s) => !s.extra && s.atS !== undefined);
  if (timed >= 0) return timed;
  return Math.min(1, steps.length - 1);
}

const r2 = (n: number) => Math.round(n * 100) / 100;

export function cupAlt({ fill, crema, chocolate }: Omit<CupState, "alt" | "steam">): string {
  if (fill < 1) {
    return chocolate > 0.5 ? "Tasse vide, un carré de chocolat au fond" : "Tasse vide";
  }
  if (fill < 30) return "Un fond de café dans la tasse";
  if (fill < 70) return "Tasse à moitié pleine";
  return crema > 0.5 ? "Tasse pleine avec sa crema" : "Tasse pleine";
}

export function cupStates(steps: RecipeStep[]): CupState[] {
  const start = shotStartIndex(steps);
  const last = steps.length - 1;
  const chocolateAt = steps.findIndex((s) => s.extra?.object === "chocolate");

  return steps.map((step, i) => {
    if (step.cup) return step.cup;

    // Progress through the extraction: 0 at the shot start, 1 at the last step.
    const p = i < start ? -1 : last > start ? (i - start) / (last - start) : 1;
    const hasChocolate = chocolateAt >= 0 && i >= chocolateAt;

    const fill = p < 0 ? 0 : FILL_START + (FILL_END - FILL_START) * p;
    const crema = p < 0 ? 0 : 0.9 * p;
    const steam = p < 0 ? 0 : Math.max(0, (p - 0.2) / 0.8);
    const chocolate = !hasChocolate ? 0 : p < 0 ? 1 : Math.pow(1 - p, 1.3);

    const state = { fill: r2(fill), crema: r2(crema), chocolate: r2(chocolate), steam: r2(steam) };
    return { ...state, alt: cupAlt(state) };
  });
}

/* ── Motion ────────────────────────────────────────────────────────────────
 * The mockup tuned its motion per frame at 60 fps. These versions take the elapsed time,
 * so the cup moves the same on 30, 60 or 120 Hz screens.
 */

const FRAME = 1 / 60;

export interface Spring {
  value: number;
  velocity: number;
}

/**
 * Liquid level spring: velocity = (velocity + (target − level) × 0.06) × 0.84 per 60 fps frame,
 * integrated in fixed 1/60 s steps (with a fractional last step) for any frame time.
 */
export function stepSpring(s: Spring, target: number, dt: number): Spring {
  let { value, velocity } = s;
  let left = Math.min(dt, 0.25); // a long stall must not explode the spring
  while (left > 1e-6) {
    const h = Math.min(FRAME, left) / FRAME; // fraction of a 60 fps frame
    velocity = (velocity + (target - value) * 0.06 * h) * Math.pow(0.84, h);
    value += velocity * h;
    left -= FRAME * h;
  }
  return { value, velocity };
}

/** Exponential ease: `rate` is the share of the gap closed per 60 fps frame (e.g. 0.05). */
export function stepEase(value: number, target: number, rate: number, dt: number): number {
  const k = 1 - Math.pow(1 - rate, dt / FRAME);
  return value + (target - value) * k;
}
