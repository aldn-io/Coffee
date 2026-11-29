import { Suspense } from "react";
import { Screen } from "@/components/Screen";
import { DEFAULT_SCALE, getActiveGrinder, getCollection, getLastCoffeeId } from "@/data/repo";
import { requireProfile } from "@/lib/auth";
import { Cadran } from "./Cadran";

/** Le cadran: the home screen, a grinder dial that selects a coffee. */
export default function Home() {
  return (
    <Suspense fallback={<Screen fit="fixed" />}>
      <Dial />
    </Suspense>
  );
}

async function Dial() {
  const user = await requireProfile();
  const [items, lastId, grinder] = await Promise.all([
    getCollection(),
    getLastCoffeeId(),
    getActiveGrinder(),
  ]);

  return (
    <Cadran
      // A newly added coffee resets the dial onto it (Next keeps this screen mounted).
      key={lastId}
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
      scale={grinder?.grindScale ?? DEFAULT_SCALE}
      initial={user.firstName.charAt(0).toUpperCase()}
    />
  );
}
