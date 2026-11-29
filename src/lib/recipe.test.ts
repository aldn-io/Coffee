import { describe, expect, it } from "vitest";
import { recipes } from "@/data/fixtures";
import { formatDuration, formatNum } from "./format";
import { extraTimes, stepSummary, ticketMeta } from "./recipe";

const byId = (id: string) => recipes.find((r) => r.id === id)!;

describe("recipe helpers", () => {
  it("summarises steps and extras", () => {
    expect(stepSummary(byId("guji-1").steps)).toBe("5 ÉTAPES · 1 EXTRA");
    expect(stepSummary(byId("guji-3").steps)).toBe("3 ÉTAPES");
    expect(stepSummary([byId("guji-3").steps[0]])).toBe("1 ÉTAPE");
  });

  it("writes ticket lines like the mockup", () => {
    expect(ticketMeta(byId("guji-2"))).toBe("18 → 40 g · 30 s");
    expect(ticketMeta(byId("guji-3"))).toBe("18 → 27 g · 25 s");
    expect(ticketMeta(byId("guji-4"))).toBe("18 → 36 g · lait");
  });

  it("collects timed extras for the curve", () => {
    expect(extraTimes(byId("guji-1"))).toEqual([0]);
  });
});

describe("durations and numbers", () => {
  it("formats durations", () => {
    expect(formatDuration(26)).toBe("26 s");
    expect(formatDuration(180)).toBe("3 min");
    expect(formatDuration(195)).toBe("3 min 15");
  });

  it("pads N°", () => {
    expect(formatNum(1)).toBe("01");
    expect(formatNum(12)).toBe("12");
  });
});
