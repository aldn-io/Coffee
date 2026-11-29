/**
 * Le cadran: geometry of the grinder dial.
 * The mockup uses 7° per grind unit on a 0–30 scale. Real grinders have wider ranges,
 * so the angle per unit shrinks to keep the whole range within MAX_ARC degrees.
 */
import type { GrindScale } from "@/data/types";

export const MAX_DEG_PER_UNIT = 7;
export const MAX_ARC = 300;

export function degPerUnit(scale: GrindScale): number {
  const range = scale.max - scale.min;
  if (range <= 0) return MAX_DEG_PER_UNIT;
  return Math.min(MAX_DEG_PER_UNIT, MAX_ARC / range);
}

/** Angle of a grind value on the dial, clockwise from the top, in degrees. */
export function markerAngle(grind: number, scale: GrindScale): number {
  return (grind - scale.min) * degPerUnit(scale);
}

/** Dial rotation that brings `grind` under the pointer at the top. */
export function dialRotation(grind: number, scale: GrindScale): number {
  return -markerAngle(grind, scale);
}

/** Grind value under the pointer for a given dial rotation (while dragging). */
export function grindAt(rotation: number, scale: GrindScale): number {
  const v = scale.min - rotation / degPerUnit(scale);
  return Math.max(scale.min, Math.min(scale.max, Math.round(v)));
}

/** Index of the coffee whose marker is closest to the pointer at this rotation. */
export function nearestIndex(rotation: number, grinds: number[], scale: GrindScale): number {
  let best = 0;
  let bestGap = Infinity;
  grinds.forEach((g, i) => {
    const gap = Math.abs(dialRotation(g, scale) - rotation);
    if (gap < bestGap) {
      best = i;
      bestGap = gap;
    }
  });
  return best;
}

/** Dial rotation range while dragging: a little past the first and last coffee. */
export function rotationBounds(grinds: number[], scale: GrindScale, overshoot = 20) {
  const rots = grinds.map((g) => dialRotation(g, scale));
  return { min: Math.min(...rots) - overshoot, max: Math.max(...rots) + overshoot };
}

export interface Tick {
  value: number;
  deg: number;
  major: boolean;
}

/** One tick per unit; a long tick and a number every `majorEvery`. */
export function ticks(scale: GrindScale): Tick[] {
  const out: Tick[] = [];
  for (let v = scale.min; v <= scale.max; v++) {
    out.push({
      value: v,
      deg: markerAngle(v, scale),
      major: (v - scale.min) % scale.majorEvery === 0,
    });
  }
  return out;
}
