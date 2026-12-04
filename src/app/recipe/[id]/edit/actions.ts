"use server";

import { redirect } from "next/navigation";
import type { ErrorKey } from "@/i18n";
import { invalidate, TAGS } from "@/lib/auth";
import type { StaffParams, StepInput } from "@/lib/staff";
import { createClient } from "@/lib/supabase/server";

export interface PublishState {
  error?: ErrorKey;
}

const KINDS = new Set(["grind", "shot", "stop", "step"]);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function inRange(n: unknown, min: number, max: number): n is number {
  return typeof n === "number" && Number.isFinite(n) && n >= min && n <= max;
}

function parseParams(raw: unknown): StaffParams | null {
  const p = raw as Partial<StaffParams> | null;
  return p &&
    inRange(p.grind, 0, 200) &&
    inRange(p.dose, 1, 100) &&
    inRange(p.out, 1, 2000) &&
    inRange(p.time, 1, 3600)
    ? { grind: p.grind, dose: p.dose, out: p.out, time: p.time }
    : null;
}

function parseSteps(raw: unknown): StepInput[] | null {
  if (!Array.isArray(raw) || raw.length < 1 || raw.length > 40) return null;
  const out: StepInput[] = [];
  for (const s of raw as Partial<StepInput>[]) {
    if (!s.kind || !KINDS.has(s.kind)) return null;
    // Generated steps (grind, shot, stop) carry no text: they are worded when shown.
    const written = s.kind === "step";
    const label = written && typeof s.label === "string" ? s.label.trim() : "";
    const note = typeof s.note === "string" ? s.note.trim() : "";
    if ((written && (label.length < 1 || label.length > 200)) || note.length > 400) return null;
    out.push({
      kind: s.kind,
      meta: written && typeof s.meta === "string" ? s.meta.trim().slice(0, 40) : "",
      label: written ? label : null,
      note: note || null,
      is_extra: s.is_extra === true,
      extra_object: s.extra_object === "chocolate" ? "chocolate" : null,
      at_s: inRange(s.at_s, -3600, 3600) ? Math.round(s.at_s) : null,
    });
  }
  return out;
}

/** "Publish for everyone": a new recipe for `coffee`, signed by the user. */
export async function publishRecipe(_prev: PublishState, form: FormData): Promise<PublishState> {
  const coffeeId = String(form.get("coffee") ?? "");
  const title = String(form.get("title") ?? "")
    .trim()
    .slice(0, 60);
  let params: StaffParams | null = null;
  let steps: StepInput[] | null = null;
  try {
    params = parseParams(JSON.parse(String(form.get("params") ?? "null")));
    steps = parseSteps(JSON.parse(String(form.get("steps") ?? "null")));
  } catch {
    // malformed JSON: handled below
  }
  if (!UUID.test(coffeeId) || !params || !steps) {
    return { error: "recipeIncomplete" };
  }

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) redirect("/sign-in");

  const [{ data: coffee }, { data: profile }, { data: equipment }] = await Promise.all([
    supabase.from("coffees").select("id").eq("id", coffeeId).maybeSingle(),
    supabase.from("profiles").select("first_name, active_grinder_id").maybeSingle(),
    supabase.from("equipment").select("id, type, brand, model, grind_scale").order("shelf_slot"),
  ]);
  if (!coffee) return { error: "coffeeGone" };
  if (!profile?.first_name) redirect("/welcome");

  // Equipment is snapshotted: the recipe keeps saying what it was written for.
  const label = (e?: { brand: string | null; model: string }) =>
    e ? [e.brand, e.model].filter(Boolean).join(" ") : "";
  const machine = equipment?.find((e) => e.type === "machine");
  const grinders = equipment?.filter((e) => e.type === "grinder") ?? [];
  const grinder = grinders.find((g) => g.id === profile.active_grinder_id) ?? grinders[0];

  const { data: id, error } = await supabase.rpc("publish_recipe", {
    p_coffee_id: coffee.id,
    p_title: title,
    p_machine: label(machine),
    p_grinder: label(grinder),
    p_grinder_scale: grinder?.grind_scale ?? null,
    p_grind: params.grind,
    p_dose_g: params.dose,
    p_yield_g: params.out,
    p_time_s: params.time,
    p_preinfusion_s: 0,
    p_steps: steps as unknown as never,
  });
  if (error || !id) return { error: "recipeNotPublished" };

  invalidate(TAGS.recipes);
  // Back to the coffee's recipes, where the new one comes first.
  redirect(`/coffee/${coffeeId}`);
}
