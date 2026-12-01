/**
 * The dial screen: geometry of the dial. One stop per coffee: coffees sit evenly spaced around
 * the disc in grind order, so neighbours are similar coffees and two on the same setting never
 * collide. Turning clicks from one coffee to the next (a detent), each coffee's setting is printed
 * on the rim above it, and short notches sit between them. Only the part of the disc near the
 * pointer is drawn, so any number of coffees fits.
 */

/** Degrees between two coffees on the disc. */
export const STEP = 26;
/** Short notches between two coffees. */
export const NOTCHES = 3;
/** How far from the pointer something is still drawn (the disc shows about ±50°). */
export const VISIBLE = 80;

/** Dial order: by grind, then by N° for coffees on the same setting. */
export function dialOrder<T extends { grind: number; num: number }>(items: T[]): T[] {
  return [...items].sort((a, b) => a.grind - b.grind || a.num - b.num);
}

/** Angle of the k-th coffee on the disc, clockwise from the top, in degrees. */
export function markerAngle(k: number): number {
  return k * STEP;
}

/** Dial rotation that brings the k-th coffee under the pointer. */
export function dialRotation(k: number): number {
  return -markerAngle(k);
}

/** The coffee under the pointer for a dial rotation (while turning, and to snap on release). */
export function indexAt(rotation: number, count: number): number {
  return Math.max(0, Math.min(count - 1, Math.round(-rotation / STEP)));
}

/** How far a drag can turn: a little past the first and the last coffee. */
export function rotationBounds(count: number, overshoot = STEP / 3) {
  return { min: dialRotation(count - 1) - overshoot, max: overshoot };
}

/**
 * Notchy turning: the dial lingers at each coffee and hurries between two, like a detent.
 * Coffees stay exactly where they are; the curve's slope is lowest there (1 − strength) and
 * highest halfway (1 + strength).
 */
export function detent(rotation: number, strength = 0.75): number {
  const x = rotation / STEP;
  return (x - (strength / (2 * Math.PI)) * Math.sin(2 * Math.PI * x)) * STEP;
}

/** Whether something at `deg` on the disc is near the pointer at this rotation. */
export function nearPointer(deg: number, rotation: number): boolean {
  return Math.abs(deg + rotation) <= VISIBLE;
}

export interface Tick {
  deg: number;
  major: boolean;
  /** The setting of the coffee at a major tick. */
  label?: number;
}

/** A long tick and the setting at each coffee, short notches between, and a few past both ends. */
export function rimTicks(grinds: number[]): Tick[] {
  const out: Tick[] = [];
  for (let k = -2; k <= grinds.length + 1; k++) {
    const coffee = k >= 0 && k < grinds.length;
    out.push({ deg: markerAngle(k), major: coffee, label: coffee ? grinds[k] : undefined });
    if (k <= grinds.length) {
      for (let j = 1; j <= NOTCHES; j++) {
        out.push({ deg: markerAngle(k) + (j * STEP) / (NOTCHES + 1), major: false });
      }
    }
  }
  return out;
}
