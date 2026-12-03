import { describe, expect, it } from "vitest";
import { arrange, isMark, isRecipeOrder, NO_STATS, ratingScore, type Listed } from "./ratings";

const item = (id: string, over: Partial<Listed> = {}): Listed & { id: string } => ({
  id,
  stats: NO_STATS,
  mine: false,
  published: true,
  date: "2026-12-01T10:00:00Z",
  ...over,
});
const ids = (xs: { id: string }[]) => xs.map((x) => x.id);

describe("ratingScore", () => {
  it("is 0 before any rating", () => {
    expect(ratingScore(NO_STATS)).toBe(0);
  });

  it("lets many good ratings outrank a single perfect one", () => {
    const one = ratingScore({ rating: 5, ratings: 1, brews: 1 });
    const many = ratingScore({ rating: 4.6, ratings: 20, brews: 20 });
    expect(many).toBeGreaterThan(one);
    expect(one).toBeGreaterThan(ratingScore({ rating: 2, ratings: 3, brews: 3 }));
  });
});

describe("arrange", () => {
  const a = item("a", { date: "2026-12-01T10:00:00Z", stats: { rating: 4, ratings: 3, brews: 9 } });
  const b = item("b", {
    date: "2026-12-03T10:00:00Z",
    stats: { rating: 4.8, ratings: 6, brews: 2 },
  });
  const c = item("c", { date: "2026-12-02T10:00:00Z" });
  const draft = item("draft", { mine: true, published: false, date: "2026-12-04T10:00:00Z" });
  const minePublished = item("mine", { mine: true, date: "2026-11-30T10:00:00Z" });
  const all = [a, b, c, draft, minePublished];

  it("recent: published ones, newest first, mine among them; drafts left out", () => {
    expect(ids(arrange(all, "recent"))).toEqual(["b", "c", "a", "mine"]);
  });

  it("popular: most brewed first", () => {
    expect(ids(arrange(all, "popular"))).toEqual(["a", "b", "c", "mine"]);
  });

  it("rated: best score first, the unrated after, newest first", () => {
    expect(ids(arrange(all, "rated"))).toEqual(["b", "a", "c", "mine"]);
  });

  it("mine: only mine, drafts included, newest first", () => {
    expect(ids(arrange(all, "mine"))).toEqual(["draft", "mine"]);
  });
});

describe("guards", () => {
  it("knows the marks and the orders", () => {
    expect([0, 1, 5, 6, 2.5, "3"].map(isMark)).toEqual([false, true, true, false, false, false]);
    expect(["recent", "popular", "rated", "mine", "best"].map(isRecipeOrder)).toEqual([
      true,
      true,
      true,
      true,
      false,
    ]);
  });
});
