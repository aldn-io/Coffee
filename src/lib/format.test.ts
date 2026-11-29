import { describe, expect, it } from "vitest";
import { formatGrams, formatRatio, formatStepTime } from "./format";

describe("formatRatio", () => {
  it("matches the mockup's « RATIO 1:2,0 »", () => {
    expect(formatRatio(18, 36)).toBe("1:2,0");
  });

  it("uses a French decimal comma and one decimal", () => {
    expect(formatRatio(18, 40)).toBe("1:2,2");
    expect(formatRatio(15, 250)).toBe("1:16,7");
  });

  it("handles a missing dose", () => {
    expect(formatRatio(0, 36)).toBe("1:–");
  });
});

describe("formatStepTime", () => {
  it("formats seconds from the shot start", () => {
    expect(formatStepTime(0)).toBe("0:00");
    expect(formatStepTime(28)).toBe("0:28");
    expect(formatStepTime(185)).toBe("3:05");
  });

  it("uses a true minus sign before the shot", () => {
    expect(formatStepTime(-60)).toBe("−1:00");
  });
});

describe("formatGrams", () => {
  it("keeps the unit on the same line", () => {
    expect(formatGrams(18)).toBe("18 g");
    expect(formatGrams(18.5)).toBe("18,5 g");
  });
});
