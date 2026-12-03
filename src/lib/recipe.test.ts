import { describe, expect, it } from "vitest";
import { fill, t } from "@/i18n";
import { recipes } from "@/data/fixtures";
import { formatDuration, formatNum } from "./format";
import { ticketMeta } from "./recipe";

const byId = (id: string) => recipes.find((r) => r.id === id)!;

describe("recipe helpers", () => {
  it("writes ticket lines like the mockup", () => {
    const ticket = (y: number, detail: string) =>
      fill(t.recipe.ticket, { dose: 18, yield: y, detail });
    expect(ticketMeta(byId("guji-2"))).toBe(ticket(40, formatDuration(30)));
    expect(ticketMeta(byId("guji-3"))).toBe(ticket(27, formatDuration(25)));
    expect(ticketMeta(byId("guji-4"))).toBe(ticket(36, t.recipe.milk));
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
