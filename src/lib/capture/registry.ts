import "server-only";
import { createClient } from "@/lib/supabase/server";
import { bagToDraft, parseQuantity } from "./coffee";
import { takeCaptureCall } from "./limit";
import type { CaptureResult, CoffeeDraft } from "./schemas";
import { normaliseRegistryRecord, fakeExternals } from "./vision";

/** Barcode that the fake registry knows (e2e). Valid EAN-13. */
export const FAKE_KNOWN_BARCODE = "4006381333931";

const OFF_FIELDS = "product_name,product_name_fr,brands,quantity,origins,countries,categories_tags";

/**
 * « CODE »: a scanned barcode → a coffee. Our shared base first (another user may have added it),
 * then Open Food Facts. Only the barcode leaves the server.
 */
export async function lookupBarcode(
  code: string,
): Promise<CaptureResult<{ draft: CoffeeDraft; complete: boolean }>> {
  const supabase = await createClient();
  const { data: known } = await supabase
    .from("coffees")
    .select("id, region, country, roaster, roast, process, weight_g")
    .eq("barcode", code)
    .maybeSingle();
  if (known) {
    return {
      ok: true,
      value: {
        complete: true,
        draft: {
          coffeeId: known.id,
          region: known.region,
          country: known.country,
          roaster: known.roaster,
          roast: known.roast,
          process: known.process,
          weightG: known.weight_g,
          barcode: code,
          source: "registry",
        },
      },
    };
  }

  let product: Record<string, unknown> | null = null;
  if (fakeExternals()) {
    product =
      code === FAKE_KNOWN_BARCODE
        ? { product_name: "Café en grains Sidamo", categories_tags: ["en:coffees"] }
        : null;
  } else {
    try {
      const res = await fetch(
        `https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=${OFF_FIELDS}`,
        { headers: { "User-Agent": "MaCafeotheque/0.1" }, signal: AbortSignal.timeout(6000) },
      );
      const body = (await res.json()) as { status?: number; product?: Record<string, unknown> };
      product = body.status === 1 && body.product ? body.product : null;
    } catch {
      return {
        ok: false,
        error: "Le registre ne répond pas. Réessaie ou prends le paquet en photo.",
        fallback: "photo",
      };
    }
  }

  if (!product) {
    return { ok: false, error: "Ce code n’est pas dans le registre.", fallback: "photo" };
  }
  const categories = (product.categories_tags as string[] | undefined) ?? [];
  if (!categories.some((c) => /coffee|caf[eé]/i.test(c))) {
    return { ok: false, error: "Ce produit n’est pas un café.", fallback: "photo" };
  }

  const reading = (await takeCaptureCall("registry"))
    ? await normaliseRegistryRecord(product)
    : ({ ok: false, error: "limit" } as const);
  if (reading.ok) {
    return { ok: true, value: bagToDraft(reading.value, { barcode: code, source: "registry" }) };
  }

  // No Claude: map the record's fields as they are; the manual form fills the gaps.
  const name = String(product.product_name_fr ?? product.product_name ?? "").trim();
  return {
    ok: true,
    value: bagToDraft(
      {
        is_coffee_bag: true,
        region: name || null,
        country:
          String(product.origins ?? "")
            .split(",")[0]
            ?.trim() || null,
        roaster:
          String(product.brands ?? "")
            .split(",")[0]
            ?.trim() || null,
        roast: null,
        process: null,
        weight_g: parseQuantity(product.quantity as string | undefined),
        confidence: "low",
      },
      { barcode: code, source: "registry" },
    ),
  };
}
