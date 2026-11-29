import { describe, expect, it } from "vitest";
import { safeNext } from "./auth-paths";

describe("safeNext", () => {
  it("keeps in-app paths", () => {
    expect(safeNext("/partition/abc")).toBe("/partition/abc");
    expect(safeNext("/comptoir?x=1")).toBe("/comptoir?x=1");
  });

  it("refuses anything that could leave the site", () => {
    expect(safeNext("https://evil.example")).toBe("/");
    expect(safeNext("//evil.example")).toBe("/");
    expect(safeNext("/\\evil.example")).toBe("/");
    expect(safeNext(null)).toBe("/");
  });
});
