import "server-only";
import { getCollection, getLastCoffeeId } from "@/data/repo";
import { requireProfile } from "@/lib/auth";
import type { DialScreenProps } from "./DialScreen";

/** What the dial shows, for the home page (app/HomeLoader.tsx). */
export async function getDialProps(): Promise<DialScreenProps> {
  const user = await requireProfile();
  const [items, lastId] = await Promise.all([getCollection(), getLastCoffeeId()]);
  return {
    items: items.map(({ coffee, entry, recipe }) => ({
      id: coffee.id,
      num: entry.num,
      shortCode: entry.shortCode,
      country: coffee.country,
      region: coffee.region,
      roaster: coffee.roaster,
      roast: coffee.roast,
      recipeId: recipe.id,
      grind: recipe.grind,
      doseG: recipe.doseG,
      yieldG: recipe.yieldG,
      timeS: recipe.timeS,
    })),
    initialId: lastId,
    initial: user.firstName.charAt(0).toUpperCase(),
  };
}
