import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { DESKTOP_QUERY, qrPath } from "./desktop";

describe("desktop", () => {
  it("hides the app with the same query that shows the desktop page", () => {
    const css = readFileSync("src/components/DesktopGate.module.css", "utf8");
    expect(css).toContain(`@media ${DESKTOP_QUERY}`);
  });

  it("draws a QR code with its finder patterns", () => {
    const { size, d } = qrPath("https://coffee.example/sign-in");
    // A QR code is 17 + 4 × version modules wide.
    expect(size).toBeGreaterThanOrEqual(21);
    expect((size - 17) % 4).toBe(0);
    // The top-left finder pattern starts with a 7-module dark run in the corner.
    expect(d.startsWith("M0 0h7v1h-7z")).toBe(true);
    // Every square stays inside the grid.
    for (const [, x, y, w] of d.matchAll(/M(\d+) (\d+)h(\d+)/g)) {
      expect(Number(x) + Number(w)).toBeLessThanOrEqual(size);
      expect(Number(y)).toBeLessThan(size);
    }
  });

  it("encodes a longer address in a bigger code", () => {
    const short = qrPath("https://coffee.example/");
    const long = qrPath(`https://coffee.example/recipe/${"a".repeat(80)}`);
    expect(long.size).toBeGreaterThan(short.size);
  });
});
