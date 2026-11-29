import "server-only";
import { cacheLife, cacheTag, io } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "./supabase/server";

export interface CurrentUser {
  id: string;
  email: string;
  firstName: string | null;
}

/** Cache tags for session-derived data; Server Actions refresh them with updateTag(). */
export const TAGS = {
  profile: "profile",
  collection: "collection",
  equipment: "equipment",
  recipes: "recipes",
} as const;

/**
 * The signed-in user. Reads the session cookie, so callers sit behind <Suspense>.
 * `use cache: private` keeps it per browser session and lets Next prefetch authenticated
 * screens, which the view-transition morphs need.
 */
export async function getCurrentUser(): Promise<CurrentUser> {
  "use cache: private";
  cacheTag(TAGS.profile);
  cacheLife({ stale: 300 });

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) redirect("/connexion");

  const { data: profile } = await supabase
    .from("profiles")
    .select("first_name")
    .eq("id", claims.sub)
    .maybeSingle();

  return {
    id: claims.sub,
    email: typeof claims.email === "string" ? claims.email : "",
    firstName: profile?.first_name ?? null,
  };
}

/** Like getCurrentUser, but a first name is required (it signs recipes): asks for it once. */
export async function requireProfile(): Promise<CurrentUser & { firstName: string }> {
  const user = await getCurrentUser();
  if (user.firstName) return { ...user, firstName: user.firstName };

  // The cached answer can predate the name just saved (in development Next serves a private
  // result once more while refreshing it). Only a missing name is re-read, so this runs once.
  // io(): keeps this uncached read (Supabase checks token expiry with Date.now()) out of prerenders.
  await io();
  const supabase = await createClient();
  const { data } = await supabase
    .from("profiles")
    .select("first_name")
    .eq("id", user.id)
    .maybeSingle();
  if (!data?.first_name) redirect("/bienvenue");
  return { ...user, firstName: data.first_name };
}
