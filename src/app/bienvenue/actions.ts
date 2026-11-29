"use server";

import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { TAGS } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export interface WelcomeState {
  error?: string;
  saved?: boolean;
}

export async function saveFirstName(_prev: WelcomeState, form: FormData): Promise<WelcomeState> {
  const firstName = String(form.get("prenom") ?? "")
    .trim()
    .replace(/\s+/g, " ");
  if (firstName.length < 1 || firstName.length > 40) {
    return { error: "Entre un prénom (40 caractères au plus)." };
  }

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const id = data?.claims?.sub;
  if (!id) redirect("/connexion");

  const { error } = await supabase.from("profiles").update({ first_name: firstName }).eq("id", id);
  if (error) return { error: "Le prénom n’a pas pu être enregistré. Réessaie." };

  updateTag(TAGS.profile);
  // No redirect("/"): the browser's router still holds « / » as the redirect to this page
  // (visited before the name existed), so the form does a full page load instead.
  return { saved: true };
}
