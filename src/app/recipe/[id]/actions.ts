"use server";

import { redirect } from "next/navigation";
import type { ErrorKey } from "@/i18n";
import { invalidate, TAGS } from "@/lib/auth";
import { isMark } from "@/lib/ratings";
import { createClient } from "@/lib/supabase/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Supabase = Awaited<ReturnType<typeof createClient>>;

async function signedIn(): Promise<{ supabase: Supabase; userId: string }> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) redirect("/sign-in");
  return { supabase, userId };
}

/** RLS only lets me rate someone else's published recipe. */
async function saveRating(supabase: Supabase, userId: string, recipeId: string, stars: number) {
  const { error } = await supabase
    .from("recipe_ratings")
    .upsert(
      { recipe_id: recipeId, user_id: userId, stars, rated_at: new Date().toISOString() },
      { onConflict: "recipe_id,user_id" },
    );
  if (error) console.error("[recipe] rating not saved:", error.message);
  return !error;
}

/** The sheet's marks: my rating of a recipe, 1 to 5, changed as often as I like. */
export async function rateRecipe(recipeId: string, stars: number): Promise<{ error?: ErrorKey }> {
  if (!UUID.test(String(recipeId)) || !isMark(stars)) return { error: "ratingNotSaved" };
  const { supabase, userId } = await signedIn();
  if (!(await saveRating(supabase, userId, recipeId, stars))) return { error: "ratingNotSaved" };
  invalidate(TAGS.recipes);
  return {};
}

/**
 * The end of guided mode: I brewed it (popularity counts people, so a second brew changes
 * nothing), and the rating given there, if any.
 */
export async function finishRecipe(
  recipeId: string,
  stars: number | null,
): Promise<{ error?: ErrorKey }> {
  if (!UUID.test(String(recipeId)) || (stars !== null && !isMark(stars))) {
    return { error: "brewNotSaved" };
  }
  const { supabase, userId } = await signedIn();
  const { error } = await supabase
    .from("recipe_brews")
    .upsert(
      { recipe_id: recipeId, user_id: userId, brewed_at: new Date().toISOString() },
      { onConflict: "recipe_id,user_id" },
    );
  if (error) {
    console.error("[recipe] brew not saved:", error.message);
    return { error: "brewNotSaved" };
  }
  const rated = stars === null || (await saveRating(supabase, userId, recipeId, stars));
  invalidate(TAGS.recipes);
  return rated ? {} : { error: "ratingNotSaved" };
}
