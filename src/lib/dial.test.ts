import { describe, expect, it } from "vitest";
import {
  detent,
  dialOrder,
  dialRotation,
  indexAt,
  markerAngle,
  nearPointer,
  rimTicks,
  rotationBounds,
  STEP,
} from "./dial";

const coffees = [
  { id: "guji", grind: 14, num: 1 },
  { id: "huila", grind: 11, num: 2 },
  { id: "cerrado", grind: 9, num: 3 },
  { id: "nyeri", grind: 18, num: 4 },
  { id: "sidamo", grind: 14, num: 5 },
];

describe("dial", () => {
  it("orders coffees by grind, then by N° on the same setting", () => {
    expect(dialOrder(coffees).map((c) => c.id)).toEqual([
      "cerrado",
      "huila",
      "guji",
      "sidamo",
      "nyeri",
    ]);
  });

  it("gives every coffee its own stop, even on the same setting", () => {
    expect(markerAngle(2)).toBe(2 * STEP);
    expect(markerAngle(3)).toBe(3 * STEP);
    expect(dialRotation(2)).toBe(-2 * STEP);
  });

  it("knows the coffee under the pointer, and snaps to it", () => {
    expect(indexAt(-2 * STEP, 5)).toBe(2);
    expect(indexAt(-2 * STEP - STEP * 0.4, 5)).toBe(2);
    expect(indexAt(-2 * STEP - STEP * 0.6, 5)).toBe(3);
    expect(indexAt(40, 5)).toBe(0);
    expect(indexAt(-999, 5)).toBe(4);
    expect(rotationBounds(5)).toEqual({ min: -4 * STEP - STEP / 3, max: STEP / 3 });
  });

  it("turns in notches: lingers at each coffee, hurries between", () => {
    expect(detent(0)).toBeCloseTo(0);
    expect(detent(-STEP)).toBeCloseTo(-STEP);
    expect(detent(-STEP / 2)).toBeCloseTo(-STEP / 2);
    // A tenth of a step past a coffee moves the dial much less than that…
    expect(Math.abs(detent(-STEP * 0.1))).toBeLessThan(STEP * 0.05);
    // …and it never turns back.
    for (let r = -60; r < 60; r += 0.5) expect(detent(r + 0.5)).toBeGreaterThan(detent(r));
  });

  it("prints each coffee's setting on the rim, with notches between", () => {
    const ticks = rimTicks([9, 11, 14]);
    expect(ticks.filter((t) => t.major).map((t) => t.label)).toEqual([9, 11, 14]);
    expect(ticks.filter((t) => t.major).map((t) => t.deg)).toEqual([0, STEP, 2 * STEP]);
    expect(ticks.some((t) => t.deg === STEP / 4 && !t.major)).toBe(true);
  });

  it("only draws what is near the pointer", () => {
    expect(nearPointer(2 * STEP, dialRotation(2))).toBe(true);
    expect(nearPointer(10 * STEP, dialRotation(2))).toBe(false);
  });
});
