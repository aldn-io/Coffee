import { describe, expect, it } from "vitest";
import en from "./messages/en.json";
import fr from "./messages/fr.json";
import { fill, plural } from ".";

type Tree = { [key: string]: string | Tree };

/** "a.b.c" → string, for every leaf. */
function leaves(tree: Tree, prefix = ""): Map<string, string> {
  const out = new Map<string, string>();
  for (const [k, v] of Object.entries(tree)) {
    if (typeof v === "string") out.set(prefix + k, v);
    else for (const [kk, vv] of leaves(v, `${prefix}${k}.`)) out.set(kk, vv);
  }
  return out;
}

const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe("message catalogues", () => {
  const reference = leaves(fr);

  it.each([["en", en]])("%s has exactly the keys of fr, with the same placeholders", (_, cat) => {
    const other = leaves(cat as Tree);
    expect([...other.keys()].sort()).toEqual([...reference.keys()].sort());
    for (const [key, text] of reference) {
      expect(placeholders(other.get(key)!), key).toEqual(placeholders(text));
    }
  });

  it("has no empty text", () => {
    for (const cat of [fr, en]) {
      for (const [key, text] of leaves(cat as Tree)) expect(text.trim(), key).not.toBe("");
    }
  });
});

describe("fill and plural", () => {
  it("fills placeholders and leaves unknown ones visible", () => {
    expect(fill("N° {num}", { num: "01" })).toBe("N° 01");
    expect(fill("{a} {b}", { a: 1 })).toBe("1 {b}");
  });

  it("picks the plural form", () => {
    const forms = { one: "{n} item", other: "{n} items" };
    expect(plural(forms, 1)).toBe("1 item");
    expect(plural(forms, 5)).toBe("5 items");
  });
});
