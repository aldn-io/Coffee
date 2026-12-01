import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { coffeeId, recipeId, SEED_USERS } from "../scripts/seed-ids";
import { ALLONGE, AS_CAMILLE, GUJI } from "./routes";
import { fill, fixtures, matching, plural, t } from "./text";

/**
 * P3 "done when": two accounts see each other's published recipes,
 * never each other's equipment or collection.
 */

test.describe("as Camille", () => {
  test.use(AS_CAMILLE);

  test("reads Antonin's published recipe, with her own among the other recipes", async ({
    page,
  }) => {
    await page.goto(GUJI);
    await expect(page.getByText(fill(t.recipe.byline, { author: "Antonin" }))).toBeVisible();
    const tickets = page.getByRole("region", { name: matching(t.recipe.others) }).getByRole("link");
    await expect(tickets).toHaveCount(3);
    await expect(tickets.first()).toContainText(fill(t.common.by, { author: "CAMILLE" }));
  });

  test("sees only her own shelf and collection", async ({ page }) => {
    await page.goto("/profile");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Camille");
    await expect(page.getByText("C40")).toBeVisible();
    await expect(page.getByText("Bambino Plus")).toHaveCount(0);

    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Guji");
    await expect(page.locator("[data-marker]:visible")).toHaveCount(1); // Antonin has 4
  });

  test("publishes a recipe that Antonin then sees", async ({ page, browser }) => {
    // Unique per run: both browser projects (and retries) publish into the same database.
    const title = `Nyeri ${Date.now().toString(36)}`;
    await page.goto(`/recipe/${recipeId("nyeri-1")}/edit`);
    await page.getByLabel(t.edit.titleLabel).fill(title);
    await page.getByRole("button", { name: t.edit.addExtra }).click();
    await page.keyboard.type("A square of chocolate");
    await page.getByRole("button", { name: t.edit.publish }).click();

    await expect(page).toHaveURL(/\/recipe\/[0-9a-f-]{36}$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
    await expect(
      page.getByText(`${fill(t.recipe.byline, { author: "Camille" })} · Comandante C40`),
    ).toBeVisible();
    await expect(page.getByText(matching(t.recipe.number))).toBeVisible();
    await expect(
      page.getByText(`${plural(t.recipe.steps, 4)} · ${plural(t.recipe.extras, 1)}`),
    ).toBeVisible();

    const antonin = await browser.newContext({ storageState: "e2e/.auth/antonin.json" });
    const other = await antonin.newPage();
    await other.goto(`/recipe/${recipeId("nyeri-1")}`);
    await expect(
      other.getByRole("link", { name: new RegExp(`${title}.*PAR CAMILLE`) }),
    ).toBeVisible();
    await antonin.close();
  });
});

test.describe("row level security, straight against the API", () => {
  test("Camille cannot read or change what is Antonin's", async () => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const admin = createClient(url, process.env.SUPABASE_SECRET_KEY!, {
      auth: { persistSession: false },
    });
    const { data: link, error: linkError } = await admin.auth.admin.generateLink({
      type: "magiclink",
      email: SEED_USERS.camille.email,
    });
    if (linkError) throw linkError;
    const camille = createClient(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
      auth: { persistSession: false },
    });
    const { error: signInError } = await camille.auth.verifyOtp({
      type: "magiclink",
      token_hash: link.properties.hashed_token,
    });
    expect(signInError).toBeNull();

    const { data: equipment } = await camille.from("equipment").select("model");
    expect(equipment?.map((e) => e.model)).toEqual(["C40"]);

    const { data: collection } = await camille.from("user_coffees").select("short_code");
    expect(collection).toHaveLength(1);

    const { data: recipes } = await camille.from("recipes").select("id");
    expect(recipes?.map((r) => r.id)).toContain(recipeId("guji-1")); // published: shared

    // Antonin added the coffees: Camille cannot correct them (decision 9).
    const { data: changed } = await camille
      .from("coffees")
      .update({ roaster: "Pirate" })
      .eq("id", coffeeId("guji"))
      .select();
    expect(changed).toEqual([]);

    // Nor sign a recipe as someone else.
    const { data: signed } = await camille
      .from("recipes")
      .update({ author_name: "Antonin", title: "Stolen" })
      .eq("id", recipeId("guji-2")) // her own
      .select("author_name, title");
    expect(signed).toEqual([{ author_name: "Camille", title: "Stolen" }]);
    await camille
      .from("recipes")
      .update({ title: fixtures.recipes.find((r) => r.id === "guji-2")?.title })
      .eq("id", recipeId("guji-2"));

    // Signed-out visitors read nothing at all.
    const anon = createClient(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
      auth: { persistSession: false },
    });
    const { data: anonCoffees } = await anon.from("coffees").select("id");
    expect(anonCoffees ?? []).toEqual([]);
  });
});

test("Antonin's own screens are untouched by Camille's data", async ({ page }) => {
  await page.goto("/profile");
  await expect(page.getByText("Bambino Plus")).toBeVisible();
  await expect(page.getByText("C40")).toHaveCount(0);
  await page.goto(ALLONGE);
  await expect(page.getByText(fill(t.recipe.byline, { author: "Camille" }))).toBeVisible();
});
