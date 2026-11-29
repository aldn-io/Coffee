/**
 * Data access used by the screens, backed by Supabase as the signed-in user (RLS applies).
 *
 * Each read is a `use cache: private` function: it reads the session cookie, keeps its result
 * per browser session, and lets Next prefetch authenticated screens (needed for the
 * view-transition morphs). Callers sit behind <Suspense>. Server Actions refresh with updateTag().
 *
 */
import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { TAGS } from "@/lib/auth";
import type { Tables } from "@/lib/supabase/database.types";
import { createClient } from "@/lib/supabase/server";
import type {
  CollectionEntry,
  Coffee,
  Equipment,
  GrindScale,
  Profile,
  Recipe,
  RecipeStep,
} from "./types";

export interface CollectionItem {
  coffee: Coffee;
  entry: CollectionEntry;
  recipe: Recipe;
}

export const DEFAULT_SCALE: GrindScale = { min: 0, max: 30, majorEvery: 5 };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const RECIPE_COLUMNS =
  "id, num, coffee_id, title, author_name, machine, grinder, grind, dose_g, yield_g, time_s, preinfusion_s, with_milk";
const COFFEE_COLUMNS = "id, region, country, roaster, roast, barcode, weight_g";

type RecipeRow = Pick<
  Tables<"recipes">,
  | "id"
  | "num"
  | "coffee_id"
  | "title"
  | "author_name"
  | "machine"
  | "grinder"
  | "grind"
  | "dose_g"
  | "yield_g"
  | "time_s"
  | "preinfusion_s"
  | "with_milk"
>;
type CoffeeRow = Pick<
  Tables<"coffees">,
  "id" | "region" | "country" | "roaster" | "roast" | "barcode" | "weight_g"
>;

// ── Row → domain mapping ──────────────────────────────────────────────────────

function toCoffee(r: CoffeeRow): Coffee {
  return {
    id: r.id,
    region: r.region,
    country: r.country,
    roaster: r.roaster || "[Torréfacteur]",
    roast: r.roast ?? "moyenne",
    barcode: r.barcode ?? undefined,
    weightG: r.weight_g ?? undefined,
  };
}

function toStep(r: Tables<"recipe_steps">): RecipeStep {
  return {
    id: r.id,
    meta: r.meta,
    label: r.label,
    note: r.note ?? undefined,
    extra: r.is_extra
      ? { object: r.extra_object === "chocolate" ? "chocolate" : undefined }
      : undefined,
    atS: r.at_s ?? undefined,
    cup: (r.cup as RecipeStep["cup"] | null) ?? undefined,
  };
}

function toRecipe(r: RecipeRow, steps: Tables<"recipe_steps">[] = []): Recipe {
  return {
    id: r.id,
    num: r.num,
    coffeeId: r.coffee_id,
    title: r.title ?? undefined,
    author: r.author_name,
    machine: r.machine,
    grinder: r.grinder,
    grind: Number(r.grind),
    doseG: Number(r.dose_g),
    yieldG: Number(r.yield_g),
    timeS: r.time_s,
    preinfusionS: r.preinfusion_s,
    withMilk: r.with_milk,
    steps: [...steps].sort((a, b) => a.position - b.position).map(toStep),
  };
}

function toScale(v: unknown): GrindScale | undefined {
  const s = v as Partial<GrindScale> | null;
  return s &&
    typeof s.min === "number" &&
    typeof s.max === "number" &&
    typeof s.majorEvery === "number"
    ? { min: s.min, max: s.max, majorEvery: s.majorEvery }
    : undefined;
}

function toEquipment(r: Tables<"equipment">): Equipment {
  return {
    id: r.id,
    type: r.type,
    brand: r.brand ?? undefined,
    model: r.model,
    shelfSlot: r.shelf_slot,
    grindScale: toScale(r.grind_scale),
  };
}

// ── Reads ─────────────────────────────────────────────────────────────────────

/** The user's coffees with the recipe that places them on the dial, in grind order. */
export async function getCollection(): Promise<CollectionItem[]> {
  "use cache: private";
  cacheTag(TAGS.collection, TAGS.recipes);
  cacheLife({ stale: 300 });

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("user_coffees")
    .select(
      `num, short_code, default_recipe_id, coffee:coffees(${COFFEE_COLUMNS}), recipe:recipes!user_coffees_default_recipe_id_fkey(${RECIPE_COLUMNS})`,
    );
  if (error) throw error;

  // Coffees without a chosen recipe use their first published one.
  const missing = data.filter((d) => !d.recipe).map((d) => d.coffee!.id);
  const fallback = new Map<string, RecipeRow>();
  if (missing.length) {
    const { data: rows, error: e2 } = await supabase
      .from("recipes")
      .select(RECIPE_COLUMNS)
      .in("coffee_id", missing)
      .not("published_at", "is", null)
      .order("num");
    if (e2) throw e2;
    for (const r of rows) if (!fallback.has(r.coffee_id)) fallback.set(r.coffee_id, r);
  }

  return data
    .map((d) => {
      const coffee = d.coffee!;
      const recipe = d.recipe ?? fallback.get(coffee.id);
      if (!recipe) return null; // no recipe yet: nothing to place on the dial
      return {
        coffee: toCoffee(coffee),
        entry: {
          coffeeId: coffee.id,
          num: d.num,
          shortCode: d.short_code,
          defaultRecipeId: recipe.id,
        },
        recipe: toRecipe(recipe),
      };
    })
    .filter((x): x is CollectionItem => x !== null)
    .sort((a, b) => a.recipe.grind - b.recipe.grind);
}

/** Coffee shown first on the dial: the most recently added for now. */
export async function getLastCoffeeId(): Promise<string> {
  "use cache: private";
  cacheTag(TAGS.collection);
  cacheLife({ stale: 300 });

  const supabase = await createClient();
  const { data } = await supabase
    .from("user_coffees")
    .select("coffee_id")
    .order("added_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return data?.coffee_id ?? "";
}

/** A recipe with its steps, its coffee, and the other published recipes for that coffee. */
export async function getRecipe(
  id: string,
): Promise<{ recipe: Recipe; coffee: Coffee; others: Recipe[] } | null> {
  "use cache: private";
  cacheTag(TAGS.recipes, `recipe:${id}`);
  cacheLife({ stale: 300 });

  if (!UUID.test(id)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("recipes")
    .select(`${RECIPE_COLUMNS}, steps:recipe_steps(*), coffee:coffees(${COFFEE_COLUMNS})`)
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  if (!data?.coffee) return null;

  const { data: others, error: e2 } = await supabase
    .from("recipes")
    .select(RECIPE_COLUMNS)
    .eq("coffee_id", data.coffee_id)
    .neq("id", id)
    .not("published_at", "is", null)
    .order("num");
  if (e2) throw e2;

  return {
    recipe: toRecipe(data, data.steps),
    coffee: toCoffee(data.coffee),
    others: others.map((o) => toRecipe(o)),
  };
}

export async function getProfile(): Promise<Profile> {
  "use cache: private";
  cacheTag(TAGS.profile, TAGS.collection, TAGS.recipes);
  cacheLife({ stale: 300 });

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub ?? "";
  const provider = (claims?.claims?.app_metadata as { provider?: string } | undefined)?.provider;

  const [profile, coffees, recipes] = await Promise.all([
    supabase.from("profiles").select("first_name").eq("id", userId).maybeSingle(),
    supabase.from("user_coffees").select("*", { count: "exact", head: true }),
    supabase.from("recipes").select("*", { count: "exact", head: true }).eq("author_id", userId),
  ]);

  return {
    firstName: profile.data?.first_name ?? "",
    authProvider: provider && provider !== "email" ? "SSO" : "E-MAIL",
    coffeesCount: coffees.count ?? 0,
    recipesCount: recipes.count ?? 0,
    units: "g",
    lang: "FR",
  };
}

export async function getEquipment(): Promise<Equipment[]> {
  "use cache: private";
  cacheTag(TAGS.equipment);
  cacheLife({ stale: 300 });

  const supabase = await createClient();
  const { data, error } = await supabase.from("equipment").select("*").order("shelf_slot");
  if (error) throw error;
  return data.map(toEquipment);
}

/** The dial's scale: the active grinder's, else the first grinder's, else the mockup's 0–30. */
export async function getActiveGrinder(): Promise<Equipment | null> {
  "use cache: private";
  cacheTag(TAGS.equipment, TAGS.profile);
  cacheLife({ stale: 300 });

  const supabase = await createClient();
  const [{ data: profile }, { data: grinders }] = await Promise.all([
    supabase.from("profiles").select("active_grinder_id").maybeSingle(),
    supabase.from("equipment").select("*").eq("type", "grinder").order("shelf_slot"),
  ]);
  if (!grinders?.length) return null;
  const active = grinders.find((g) => g.id === profile?.active_grinder_id) ?? grinders[0];
  return toEquipment(active);
}

/** Next N° for a coffee added to the collection. */
export async function getNextCoffeeNum(): Promise<number> {
  "use cache: private";
  cacheTag(TAGS.collection);
  cacheLife({ stale: 300 });

  const supabase = await createClient();
  const { data } = await supabase
    .from("user_coffees")
    .select("num")
    .order("num", { ascending: false })
    .limit(1)
    .maybeSingle();
  return (data?.num ?? 0) + 1;
}

export interface MyRecipe {
  recipe: Recipe;
  coffee: Coffee;
  published: boolean;
}

/** « Mes partitions »: the recipes you wrote, published or private, newest first. */
export async function getMyRecipes(): Promise<MyRecipe[]> {
  "use cache: private";
  cacheTag(TAGS.recipes);
  cacheLife({ stale: 300 });

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub ?? "";
  const { data, error } = await supabase
    .from("recipes")
    .select(`${RECIPE_COLUMNS}, published_at, coffee:coffees(${COFFEE_COLUMNS})`)
    .eq("author_id", userId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data
    .filter((r) => r.coffee)
    .map((r) => ({
      recipe: toRecipe(r),
      coffee: toCoffee(r.coffee!),
      published: Boolean(r.published_at),
    }));
}
