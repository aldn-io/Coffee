"use server";

import { redirect } from "next/navigation";
import type { ErrorKey } from "@/i18n";
import { invalidate, TAGS } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface RemoveState {
  error?: ErrorKey;
}

/**
 * Takes a coffee off my dial (remove_coffee: my own collection only, with the recipes I kept
 * for myself on it), then back to the dial.
 */
export async function removeCoffee(_prev: RemoveState, form: FormData): Promise<RemoveState> {
  const coffeeId = String(form.get("coffee") ?? "");
  if (!UUID.test(coffeeId)) return { error: "coffeeNotRemoved" };

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub) redirect("/sign-in");

  const { error } = await supabase.rpc("remove_coffee", { p_coffee_id: coffeeId });
  if (error) {
    console.error("[coffee] not removed:", error.message);
    return { error: "coffeeNotRemoved" };
  }

  invalidate(TAGS.collection, TAGS.recipes);
  redirect("/");
}
