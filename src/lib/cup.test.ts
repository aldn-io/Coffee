import { describe, expect, it } from "vitest";
import { t } from "@/i18n";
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
      t.cup.empty,
      t.cup.emptyChocolate,
      t.cup.bottom,
      t.cup.half,
      t.cup.fullCrema,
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

  it("pours, with a small slosh (~3 % of the move), and settles within a second", () => {
    const { s, peak } = run(60, 3);
    expect(s.value).toBeCloseTo(1, 3);
    expect(peak).toBeGreaterThan(1.01);
    expect(peak).toBeLessThan(1.05);
    expect(Math.abs(run(60, 0.8).s.value - 1)).toBeLessThan(0.02);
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
