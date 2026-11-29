"use server";

import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { TAGS } from "@/lib/auth";
import { bagToDraft, isValidBarcode, shortCode } from "@/lib/capture/coffee";
import { parseImageDataUrl } from "@/lib/capture/image";
import { LIMIT_MESSAGE, takeCaptureCall } from "@/lib/capture/limit";
import { lookupBarcode } from "@/lib/capture/registry";
import { CoffeeDraft, type CaptureResult } from "@/lib/capture/schemas";
import { readBag } from "@/lib/capture/vision";
import { initialStaff, staffToSteps } from "@/lib/staff";
import { createClient } from "@/lib/supabase/server";

type Found = CaptureResult<{ draft: CoffeeDraft; complete: boolean }>;

async function requireSession() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub) redirect("/connexion");
  return supabase;
}

/** « CODE »: a barcode read by the camera or typed in. */
export async function scanCode(code: string): Promise<Found> {
  await requireSession();
  const digits = String(code ?? "").replace(/\D/g, "");
  if (!isValidBarcode(digits)) {
    return { ok: false, error: "Ce code-barres n’est pas valide." };
  }
  return lookupBarcode(digits);
}

/** « PHOTO »: Claude reads the bag. */
export async function readBagPhoto(dataUrl: string, barcode: string | null): Promise<Found> {
  await requireSession();
  const image = parseImageDataUrl(dataUrl);
  if (!image) return { ok: false, error: "Cette photo n’a pas pu être envoyée." };
  if (!(await takeCaptureCall("bag")))
    return { ok: false, error: LIMIT_MESSAGE, fallback: "manual" };

  const reading = await readBag(image);
  if (!reading.ok) return reading;
  if (!reading.value.is_coffee_bag) {
    return { ok: false, error: "Ce n’est pas un paquet de café ?", fallback: "manual" };
  }
  return {
    ok: true,
    confidence: reading.value.confidence,
    value: bagToDraft(reading.value, {
      barcode: barcode && isValidBarcode(barcode) ? barcode : null,
      source: "photo",
    }),
  };
}

/** « Ranger dans ma caféothèque »: into the collection, with a recipe so it shows on the dial. */
export async function addCoffee(raw: unknown): Promise<{ error?: string; coffeeId?: string }> {
  const parsed = CoffeeDraft.safeParse(raw);
  if (!parsed.success) return { error: "Il manque l’origine ou le pays du café." };
  const d = parsed.data;

  const supabase = await requireSession();
  const [{ data: profile }, { data: equipment }] = await Promise.all([
    supabase.from("profiles").select("first_name, active_grinder_id").maybeSingle(),
    supabase.from("equipment").select("id, type, brand, model, grind_scale").order("shelf_slot"),
  ]);
  if (!profile?.first_name) redirect("/bienvenue");

  const label = (e?: { brand: string | null; model: string }) =>
    e ? [e.brand, e.model].filter(Boolean).join(" ") : "";
  const machine = equipment?.find((e) => e.type === "machine");
  const grinders = equipment?.filter((e) => e.type === "grinder") ?? [];
  const grinder = grinders.find((g) => g.id === profile.active_grinder_id) ?? grinders[0];
  const scale = grinder?.grind_scale as { min: number; max: number } | null | undefined;

  // Starter recipe (private until the user writes their own): an espresso, mid-scale grind.
  const params = {
    grind: scale ? Math.round((scale.min + scale.max) / 2) : 14,
    dose: 18,
    out: 36,
    time: 28,
  };

  const { data: coffeeId, error } = await supabase.rpc("add_coffee", {
    p_coffee_id: d.coffeeId as string,
    p_region: d.region,
    p_country: d.country,
    p_roaster: d.roaster,
    p_roast: d.roast as never,
    p_process: d.process as string,
    p_weight_g: d.weightG as number,
    p_barcode: d.barcode as string,
    p_source: d.source,
    p_short_code: shortCode(d.region),
    p_machine: label(machine),
    p_grinder: label(grinder),
    p_grinder_scale: scale ?? null,
    p_grind: params.grind,
    p_dose_g: params.dose,
    p_yield_g: params.out,
    p_time_s: params.time,
    p_steps: staffToSteps(initialStaff(), params) as unknown as never,
  });
  if (error || !coffeeId) {
    console.error("[capture] add_coffee failed:", error?.message);
    return { error: "Le café n’a pas pu être rangé. Réessaie." };
  }

  updateTag(TAGS.collection);
  updateTag(TAGS.recipes);
  updateTag(TAGS.profile);
  return { coffeeId };
}
