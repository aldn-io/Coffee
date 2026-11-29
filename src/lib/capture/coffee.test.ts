import { describe, expect, it } from "vitest";
import {
  applianceToDraft,
  bagToDraft,
  fitWithin,
  isValidBarcode,
  parseQuantity,
  shortCode,
} from "./coffee";

describe("capture helpers", () => {
  it("makes two-letter marker codes", () => {
    expect(shortCode("Guji")).toBe("GU");
    expect(shortCode("Él Paraíso")).toBe("EL");
    expect(shortCode("5")).toBe("XX");
  });

  it("turns a bag reading into a draft, and flags missing essentials", () => {
    const reading = {
      is_coffee_bag: true,
      region: " Huila ",
      country: "Colombie",
      roaster: null,
      roast: "moyenne" as const,
      process: "",
      weight_g: 250,
      confidence: "high" as const,
    };
    const { draft, complete } = bagToDraft(reading, { barcode: "3760000000000", source: "photo" });
    expect(draft).toMatchObject({ region: "Huila", roaster: "", process: null, weightG: 250 });
    expect(complete).toBe(true);
    expect(bagToDraft({ ...reading, country: null }, { source: "photo" }).complete).toBe(false);
  });

  it("keeps a grinder's graduation only when it makes sense", () => {
    const base = {
      is_coffee_appliance: true,
      type: "grinder" as const,
      brand: "Marque",
      model: "M54",
      kind: "meules plates 54 mm",
      usage: "espresso · filtre",
      grind_scale: { min: 0, max: 90, major_every: 10 },
      confidence: "medium" as const,
    };
    expect(applianceToDraft(base).grindScale).toEqual({ min: 0, max: 90, majorEvery: 10 });
    expect(
      applianceToDraft({ ...base, grind_scale: { min: 5, max: 5, major_every: 1 } }).grindScale,
    ).toBeNull();
    expect(applianceToDraft({ ...base, type: "machine" }).grindScale).toBeNull();
  });

  it("reads quantities", () => {
    expect(parseQuantity("250 g")).toBe(250);
    expect(parseQuantity("1 kg")).toBe(1000);
    expect(parseQuantity("0,5kg")).toBe(500);
    expect(parseQuantity("un sachet")).toBeNull();
  });

  it("checks barcode check digits", () => {
    expect(isValidBarcode("4006381333931")).toBe(true); // EAN-13
    expect(isValidBarcode("4006381333932")).toBe(false);
    expect(isValidBarcode("036000291452")).toBe(true); // UPC-A
    expect(isValidBarcode("abc")).toBe(false);
  });

  it("caps photo size for Claude", () => {
    expect(fitWithin(4032, 3024)).toEqual({ width: 1568, height: 1176 });
    expect(fitWithin(800, 600)).toEqual({ width: 800, height: 600 });
  });
});
