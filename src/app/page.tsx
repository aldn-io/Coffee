import { getCollection, getEquipment, getLastCoffeeId, getProfile } from "@/data/repo";
import { Cadran } from "./Cadran";

/** Le cadran: the home screen, a grinder dial that selects a coffee. */
export default async function Home() {
  const [items, lastId, equipment, profile] = await Promise.all([
    getCollection(),
    getLastCoffeeId(),
    getEquipment(),
    getProfile(),
  ]);
  const grinder = equipment.find((e) => e.type === "grinder");
  const scale = grinder?.grindScale ?? { min: 0, max: 30, majorEvery: 5 };

  return (
    <Cadran
      items={items.map(({ coffee, entry, recipe }) => ({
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
      }))}
      initialId={lastId}
      scale={scale}
      initial={profile.firstName.charAt(0)}
    />
  );
}
