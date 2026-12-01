import { describe, expect, it } from "vitest";
import { fill, plural, t } from "@/i18n";
import { recipes } from "@/data/fixtures";
import { formatDuration, formatNum } from "./format";
import { extraTimes, stepSummary, ticketMeta } from "./recipe";

const byId = (id: string) => recipes.find((r) => r.id === id)!;

describe("recipe helpers", () => {
  it("summarises steps and extras", () => {
    const steps = (n: number) => plural(t.recipe.steps, n);
    expect(stepSummary(byId("guji-1").steps)).toBe(`${steps(5)} · ${plural(t.recipe.extras, 1)}`);
    expect(stepSummary(byId("guji-3").steps)).toBe(steps(3));
    expect(stepSummary([byId("guji-3").steps[0]])).toBe(steps(1));
  });

  it("writes ticket lines like the mockup", () => {
    const ticket = (y: number, detail: string) =>
      fill(t.recipe.ticket, { dose: 18, yield: y, detail });
    expect(ticketMeta(byId("guji-2"))).toBe(ticket(40, formatDuration(30)));
    expect(ticketMeta(byId("guji-3"))).toBe(ticket(27, formatDuration(25)));
    expect(ticketMeta(byId("guji-4"))).toBe(ticket(36, t.recipe.milk));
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
