import { describe, expect, it } from "vitest";
import {
  degPerUnit,
  dialRotation,
  grindAt,
  markerAngle,
  nearestIndex,
  rotationBounds,
  ticks,
} from "./dial";

const mockup = { min: 0, max: 30, majorEvery: 5 };

describe("dial", () => {
  it("uses 7° per unit on the mockup's 0–30 scale", () => {
    expect(degPerUnit(mockup)).toBe(7);
    expect(markerAngle(14, mockup)).toBe(98);
    expect(dialRotation(14, mockup)).toBe(-98);
  });

  it("shrinks the angle so a wide scale fits in 300°", () => {
    const wide = { min: 0, max: 90, majorEvery: 10 };
    expect(degPerUnit(wide)).toBeCloseTo(300 / 90);
    expect(markerAngle(90, wide)).toBeCloseTo(300);
  });

  it("offsets by the scale minimum", () => {
    expect(markerAngle(5, { min: 5, max: 35, majorEvery: 5 })).toBe(0);
  });

  it("reads the grind under the pointer while turning", () => {
    expect(grindAt(-98, mockup)).toBe(14);
    expect(grindAt(-101, mockup)).toBe(14);
    expect(grindAt(-102, mockup)).toBe(15);
    expect(grindAt(40, mockup)).toBe(0);
  });

  it("snaps to the nearest coffee when released", () => {
    const grinds = [9, 11, 14, 18]; // Cerrado, Huila, Guji, Nyeri
    expect(nearestIndex(-98, grinds, mockup)).toBe(2);
    expect(nearestIndex(-110, grinds, mockup)).toBe(2);
    expect(nearestIndex(-113, grinds, mockup)).toBe(3);
    expect(nearestIndex(0, grinds, mockup)).toBe(0);
    expect(rotationBounds(grinds, mockup)).toEqual({ min: -146, max: -43 });
  });

  it("puts a major tick every 5 units", () => {
    const t = ticks(mockup);
    expect(t).toHaveLength(31);
    expect(t.filter((x) => x.major).map((x) => x.value)).toEqual([0, 5, 10, 15, 20, 25, 30]);
    expect(t[10].deg).toBe(70);
  });
});
