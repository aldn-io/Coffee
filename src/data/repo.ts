/**
 * Data access used by the screens. Backed by fixtures until P3 (Supabase).
 * Keep the signatures async so the swap does not touch callers.
 */
import * as fx from "./fixtures";
import type { Coffee, CollectionEntry, Equipment, Profile, Recipe } from "./types";

export interface CollectionItem {
  coffee: Coffee;
  entry: CollectionEntry;
  recipe: Recipe;
}

function coffeeById(id: string): Coffee | undefined {
  return fx.coffees.find((c) => c.id === id);
}

/** The user's coffees with their default recipe, ordered by grind setting (dial order). */
export async function getCollection(): Promise<CollectionItem[]> {
  return fx.collection
    .map((entry) => {
      const coffee = coffeeById(entry.coffeeId);
      const recipe = fx.recipes.find((r) => r.id === entry.defaultRecipeId);
      return coffee && recipe ? { coffee, entry, recipe } : null;
    })
    .filter((x): x is CollectionItem => x !== null)
    .sort((a, b) => a.recipe.grind - b.recipe.grind);
}

export async function getLastCoffeeId(): Promise<string> {
  return fx.lastCoffeeId;
}

export async function getRecipe(
  id: string,
): Promise<{ recipe: Recipe; coffee: Coffee; others: Recipe[] } | null> {
  const recipe = fx.recipes.find((r) => r.id === id);
  if (!recipe) return null;
  const coffee = coffeeById(recipe.coffeeId);
  if (!coffee) return null;
  const others = fx.recipes.filter((r) => r.coffeeId === recipe.coffeeId && r.id !== recipe.id);
  return { recipe, coffee, others };
}

export async function getRecipeIds(): Promise<string[]> {
  return fx.recipes.map((r) => r.id);
}

export async function getProfile(): Promise<Profile> {
  return fx.profile;
}

export async function getEquipment(): Promise<Equipment[]> {
  return [...fx.equipment].sort((a, b) => a.shelfSlot - b.shelfSlot);
}

/** Next N° for a coffee added to the collection. */
export async function getNextCoffeeNum(): Promise<number> {
  return fx.collection.length + 1;
}

/** P1 stand-ins for the capture flows (P4): the mockups' end states. */
export async function getScanResult(): Promise<Coffee> {
  return fx.registryMatch;
}

export async function getIdentifiedAppliance() {
  return fx.identifiedAppliance;
}
