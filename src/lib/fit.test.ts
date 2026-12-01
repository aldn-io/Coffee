import { describe, expect, it } from "vitest";
import { fitVar } from "./fit";

const fit = (...args: Parameters<typeof fitVar>) =>
  (fitVar(...args) as Record<string, string>)["--fit"];

describe("fitVar", () => {
  it("divides the column by the text's estimated width in em", () => {
    expect(fit("Guji")).toBe("calc((min(100vw, 430px) - 40px) / 1.84)");
    expect(fit("Yirgacheffe")).toBe("calc((min(100vw, 430px) - 40px) / 5.06)");
  });

  it("only needs the longest word to fit when the title may wrap", () => {
    expect(fit("Vanilla cortado", { wrap: true })).toBe("calc((min(100vw, 430px) - 40px) / 3.22)");
  });

  it("takes a custom width", () => {
    expect(fit("Huila", { width: "100px" })).toBe("calc((100px) / 2.30)");
  });
});
