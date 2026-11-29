import { describe, expect, it } from "vitest";
import { extractionCurve } from "./curve";

describe("extractionCurve", () => {
  const guji = extractionCurve({ preinfusionS: 8, timeS: 28, yieldG: 36, extrasAtS: [0] });

  it("reproduces the mockup's curve for 8 s / 28 s / 36 g", () => {
    expect(guji.xMax).toBe(30);
    expect(guji.preinfusionWidth).toBe(87.2);
    // Mockup: M0 119L87 117C140 110 210 58 305 14
    expect(guji.path).toBe("M0 119L87.2 117C140.2 110 210.2 58 305.2 14");
    expect(guji.end).toEqual({ x: 305.2, y: 14 });
    expect(guji.yieldLabel).toEqual({ x: 262.2, y: 38, text: "36 g" });
    expect(guji.gridX).toEqual([109, 218, 327]);
    expect(guji.extras).toEqual([{ x: 0, y: 119 }]);
  });

  it("describes itself in French", () => {
    expect(guji.ariaLabel).toBe(
      "Courbe d’extraction : préinfusion jusqu’à 8 secondes, puis la tasse monte jusqu’à 36 grammes à 28 secondes",
    );
  });

  it("scales the time axis for a 3-minute filter", () => {
    const filter = extractionCurve({ preinfusionS: 30, timeS: 180, yieldG: 250, extrasAtS: [] });
    expect(filter.xMax).toBe(180);
    expect(filter.tickLabels.map((t) => t.text)).toEqual(["0 s", "60", "120", "180"]);
    expect(filter.end.x).toBe(327);
  });

  it("skips the pre-infusion band when there is none", () => {
    const c = extractionCurve({ preinfusionS: 0, timeS: 25, yieldG: 27, extrasAtS: [] });
    expect(c.preinfusionWidth).toBe(0);
    expect(c.path.startsWith("M0 119C")).toBe(true);
  });
});
