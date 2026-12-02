import { describe, expect, it } from "vitest";
import { clientAddress, limiter } from "./rate-limit";

describe("limiter", () => {
  it("allows `max` hits per window and key, then refuses until the oldest leaves the window", () => {
    let now = 0;
    const take = limiter(3, 1000, () => now);
    const hits = [0, 100, 200].map((t) => ((now = t), take("a")));
    expect(hits).toEqual([true, true, true]);
    expect(take("a")).toBe(false);
    expect(take("b")).toBe(true); // another visitor is not affected

    now = 999;
    expect(take("a")).toBe(false);
    now = 1000; // the hit at 0 is out of the window, the ones at 100 and 200 are not
    expect(take("a")).toBe(true);
    expect(take("a")).toBe(false);
  });

  it("does not count refused hits", () => {
    let now = 0;
    const take = limiter(1, 1000, () => now);
    take("a");
    now = 500;
    expect(take("a")).toBe(false);
    now = 1000;
    expect(take("a")).toBe(true);
  });
});

describe("clientAddress", () => {
  it("takes the entry the reverse proxy added, not the ones the client sent", () => {
    expect(clientAddress("203.0.113.9")).toBe("203.0.113.9");
    expect(clientAddress("1.2.3.4, 203.0.113.9")).toBe("203.0.113.9");
    expect(clientAddress(null)).toBe("direct");
    expect(clientAddress("")).toBe("direct");
  });
});
