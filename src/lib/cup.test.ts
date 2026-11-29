import { describe, expect, it } from "vitest";
import { recipes } from "@/data/fixtures";
import { cupStates, shotStartIndex, stepEase, stepSpring, type Spring } from "./cup";

const guji = recipes.find((r) => r.id === "guji-1")!;

describe("cupStates", () => {
  const states = cupStates(guji.steps);

  it("finds the shot start after the extra", () => {
    expect(shotStartIndex(guji.steps)).toBe(2);
  });

  it("follows the handoff table within a few points", () => {
    // Handoff: fill 0, 0, 14, 55, 90 · crema 0, 0, 0, .45, .9 · choc 0, 1, 1, .4, 0 · steam 0, 0, 0, .4, 1
    expect(states.map((s) => s.fill)).toEqual([0, 0, 14, 52, 90]);
    expect(states.map((s) => s.crema)).toEqual([0, 0, 0, 0.45, 0.9]);
    expect(states.map((s) => s.chocolate)).toEqual([0, 1, 1, 0.41, 0]);
    expect(states.map((s) => s.steam)).toEqual([0, 0, 0, 0.37, 1]);
  });

  it("describes each state", () => {
    expect(states.map((s) => s.alt)).toEqual([
      "Tasse vide",
      "Tasse vide, un carré de chocolat au fond",
      "Un fond de café dans la tasse",
      "Tasse à moitié pleine",
      "Tasse pleine avec sa crema",
    ]);
  });

  it("lets an explicit cup state win", () => {
    const cup = { fill: 33, crema: 0, chocolate: 0, steam: 0, alt: "x" };
    expect(cupStates([{ ...guji.steps[0], cup }])[0]).toBe(cup);
  });
});

describe("motion", () => {
  const run = (fps: number, seconds: number) => {
    let s: Spring = { value: 0, velocity: 0 };
    let peak = 0;
    for (let f = 0; f < Math.round(seconds * fps); f++) {
      s = stepSpring(s, 1, 1 / fps);
      peak = Math.max(peak, s.value);
    }
    return { s, peak };
  };

  it("settles on the target with the mockup's bounce (~29 % of the move)", () => {
    const { s, peak } = run(60, 3);
    expect(s.value).toBeCloseTo(1, 3);
    expect(peak).toBeGreaterThan(1.2);
    expect(peak).toBeLessThan(1.35);
  });

  it("moves the same at 30, 60 and 120 Hz", () => {
    const a = run(30, 0.5).s.value;
    const b = run(60, 0.5).s.value;
    const c = run(120, 0.5).s.value;
    expect(a).toBeCloseTo(b, 2);
    expect(c).toBeCloseTo(b, 2);
  });

  it("eases by frame time", () => {
    const oneFrame = stepEase(0, 1, 0.05, 1 / 60);
    expect(oneFrame).toBeCloseTo(0.05);
    const twoHalf = stepEase(stepEase(0, 1, 0.05, 1 / 120), 1, 0.05, 1 / 120);
    expect(twoHalf).toBeCloseTo(oneFrame, 6);
  });
});
