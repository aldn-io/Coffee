"use server";

import { redirect } from "next/navigation";
import type { ErrorKey } from "@/i18n";
import { invalidate, TAGS } from "@/lib/auth";
import { GRIND_MAX, GRIND_STEP, isDialOrder, type DialOrder } from "@/lib/dial";
import { createClient } from "@/lib/supabase/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The dial's − / +: my grind setting for one of my coffees. */
export async function setGrind(coffeeId: string, grind: number): Promise<{ error?: ErrorKey }> {
  const valid =
    UUID.test(String(coffeeId)) &&
    typeof grind === "number" &&
    grind >= 0 &&
    grind <= GRIND_MAX &&
    Number.isInteger(grind / GRIND_STEP);
  if (!valid) return { error: "grindNotSaved" };

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub) redirect("/sign-in");

  // RLS: only a row of my own collection can change.
  const { data: rows, error } = await supabase
    .from("user_coffees")
    .update({ grind })
    .eq("coffee_id", coffeeId)
    .select("coffee_id");
  if (error || !rows?.length) {
    if (error) console.error("[dial] grind not saved:", error.message);
    return { error: "grindNotSaved" };
  }

  invalidate(TAGS.collection);
  return {};
}

/** The dial's sort switch: by name or by roaster, kept with my profile. */
export async function setDialOrder(order: DialOrder): Promise<{ error?: ErrorKey }> {
  if (!isDialOrder(order)) return { error: "dialOrderNotSaved" };

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const id = data?.claims?.sub;
  if (!id) redirect("/sign-in");

  const { error } = await supabase.from("profiles").update({ dial_order: order }).eq("id", id);
  if (error) {
    console.error("[dial] order not saved:", error.message);
    return { error: "dialOrderNotSaved" };
  }

  invalidate(TAGS.profile);
  return {};
}
