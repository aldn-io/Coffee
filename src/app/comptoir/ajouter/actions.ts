"use server";

import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { TAGS } from "@/lib/auth";
import { applianceToDraft } from "@/lib/capture/coffee";
import { parseImageDataUrl } from "@/lib/capture/image";
import { LIMIT_MESSAGE, takeCaptureCall } from "@/lib/capture/limit";
import { ApplianceDraft, type CaptureResult } from "@/lib/capture/schemas";
import { identifyAppliance } from "@/lib/capture/vision";
import { createClient } from "@/lib/supabase/server";

async function requireSession() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) redirect("/connexion");
  return { supabase, userId };
}

/** Le cartel: Claude identifies the appliance on the photo. */
export async function identifyPhoto(dataUrl: string): Promise<CaptureResult<ApplianceDraft>> {
  await requireSession();
  const image = parseImageDataUrl(dataUrl);
  if (!image) return { ok: false, error: "Cette photo n’a pas pu être envoyée." };
  if (!(await takeCaptureCall("appliance"))) {
    return { ok: false, error: LIMIT_MESSAGE, fallback: "manual" };
  }

  const reading = await identifyAppliance(image);
  if (!reading.ok) return reading;
  if (!reading.value.is_coffee_appliance) {
    return { ok: false, error: "Ce n’est pas un appareil à café ?", fallback: "manual" };
  }
  return { ok: true, confidence: reading.value.confidence, value: applianceToDraft(reading.value) };
}

/** « Poser sur mon comptoir »: on the next free shelf slot; a first grinder becomes the active one. */
export async function addEquipment(raw: unknown): Promise<{ error?: string }> {
  const parsed = ApplianceDraft.safeParse(raw);
  if (!parsed.success) return { error: "Il manque le modèle de l’appareil." };
  const d = parsed.data;

  const { supabase, userId } = await requireSession();
  const [{ data: last }, { data: profile }] = await Promise.all([
    supabase
      .from("equipment")
      .select("shelf_slot")
      .order("shelf_slot", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase.from("profiles").select("active_grinder_id").maybeSingle(),
  ]);

  const { data: row, error } = await supabase
    .from("equipment")
    .insert({
      user_id: userId,
      type: d.type,
      brand: d.brand,
      model: d.model,
      shelf_slot: (last?.shelf_slot ?? 0) + 1,
      source: d.source,
      grind_scale: d.grindScale,
    })
    .select("id")
    .single();
  if (error || !row) {
    console.error("[capture] add equipment failed:", error?.message);
    return { error: "L’appareil n’a pas pu être posé. Réessaie." };
  }

  if (d.type === "grinder" && !profile?.active_grinder_id) {
    await supabase.from("profiles").update({ active_grinder_id: row.id }).eq("id", userId);
  }

  updateTag(TAGS.equipment);
  updateTag(TAGS.profile);
  return {};
}
