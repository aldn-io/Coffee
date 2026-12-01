import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { SEED_USERS } from "../scripts/seed-ids";
import { newAccount, sessionFor } from "./accounts";
import { expectLabel, typeBarcode, uploadPhoto } from "./capture-helpers";
import { KNOWN_BARCODE } from "./routes";
import { fakes, fill, plural, t } from "./text";

/**
 * P4: adding a coffee (code / photo / manual) and equipment, end to end, as Lou: a brand-new
 * account for each browser project and run, so projects running side by side never share a
 * collection. The barcode registry and Claude answer with fixed data (CAPTURE_FAKE).
 * Serial: each step builds on Lou's collection from the one before.
 */
test.describe.configure({ mode: "serial" });

// Made once per worker. A failed serial group retries in a new worker, so from a new, empty Lou.
let lou: ReturnType<typeof sessionFor> | undefined;
test.use({
  storageState: async ({ browser, baseURL }, provide) => {
    lou ??= newAccount("lou", "Lou").then(({ email }) => sessionFor(browser, baseURL!, email));
    await provide(await lou);
  },
});

test("a new account starts with an empty dial", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(t.dial.emptyTitle);
});

test("CODE: bad and unknown barcodes say so, a known one prints and goes on the dial", async ({
  page,
}) => {
  await typeBarcode(page, "4006381333932"); // wrong check digit
  await expect(page.getByRole("alert").filter({ hasText: "code-barres" })).toHaveText(
    t.errors.barcodeInvalid,
  );

  await typeBarcode(page, "036000291452"); // valid UPC-A, not in the fake registry
  await expect(page.getByText(t.errors.notInRegistry)).toBeVisible();

  await typeBarcode(page, KNOWN_BARCODE);
  await expectLabel(page, t.addCoffee.source.registry);
  await expectLabel(page, fakes.registry.region);
  await expectLabel(page, fill(t.common.number, { num: "01" }));

  await page.getByRole("button", { name: t.addCoffee.store }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(fakes.registry.region);
  await expect(page.locator("[data-marker]:visible")).toHaveCount(1);
});

test("the added coffee comes with a private starter recipe", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: t.dial.readRecipe }).click();
  await expect(
    page.getByText(new RegExp(`^${fill(t.recipe.byline, { author: "Lou" })}`)),
  ).toBeVisible();
  await expect(page.getByText(plural(t.recipe.steps, 3))).toBeVisible();

  // Nobody else sees a starter recipe: it is a draft until Lou publishes her own.
  const recipeId = page.url().split("/").pop()!;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const admin = createClient(url, process.env.SUPABASE_SECRET_KEY!, {
    auth: { persistSession: false },
  });
  const { data: link, error } = await admin.auth.admin.generateLink({
    type: "magiclink",
    email: SEED_USERS.camille.email,
  });
  if (error) throw error;
  const camille = createClient(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    auth: { persistSession: false },
  });
  await camille.auth.verifyOtp({ type: "magiclink", token_hash: link.properties.hashed_token });
  const { data } = await camille.from("recipes").select("id").eq("id", recipeId);
  expect(data).toEqual([]);
});

test("My recipes shows the starter recipe as a draft", async ({ page }) => {
  await page.goto("/recipes");
  await expect(page.getByRole("listitem")).toHaveCount(1);
  await expect(page.getByRole("listitem")).toContainText(fakes.registry.region);
  await expect(page.getByRole("listitem")).toContainText(t.common.draft);
});

test("scanning a coffee already in the collection does not add it twice", async ({ page }) => {
  await typeBarcode(page, KNOWN_BARCODE);
  await expectLabel(page, fakes.registry.region);
  await page.getByRole("button", { name: t.addCoffee.store }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator("[data-marker]:visible")).toHaveCount(1);
});

test("PHOTO: Claude reads the bag, the reading can be corrected by hand", async ({ page }) => {
  await page.goto("/add");
  await page.getByRole("button", { name: t.addCoffee.modes.photo, exact: true }).click();
  await uploadPhoto(page);
  await expectLabel(page, t.addCoffee.source.photo);
  await expectLabel(page, fakes.bag.region);

  await page.getByRole("button", { name: t.addCoffee.correct }).click();
  await expect(page.getByLabel(t.addCoffee.fields.origin)).toHaveValue(fakes.bag.region);
  await page.getByLabel(t.addCoffee.fields.origin).fill("Sidamo Bensa");
  await expectLabel(page, t.addCoffee.source.manual);
  await expectLabel(page, "Sidamo Bensa");

  await page.getByRole("button", { name: t.addCoffee.store }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Sidamo Bensa");
  await expect(page.locator("[data-marker]:visible")).toHaveCount(2);
});

test("MANUEL: the label prints once origin and country are filled", async ({ page }) => {
  await page.goto("/add");
  await page.getByRole("button", { name: t.addCoffee.modes.manual, exact: true }).click();
  const store = page.getByRole("button", { name: t.addCoffee.store });
  await expect(store).toBeDisabled();

  await page.getByLabel(t.addCoffee.fields.origin).fill("Cerrado Mineiro");
  await expect(page.getByRole("article")).toHaveCount(0);
  await page.getByLabel(t.addCoffee.fields.country).fill("Brazil");
  await page.getByLabel(t.addCoffee.fields.roast).selectOption("dark");
  await expectLabel(page, `Brazil · ${t.addCoffee.unknownRoaster}`);
  await expect(store).toBeEnabled();

  await store.click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Cerrado Mineiro");
  await expect(page.locator("[data-marker]:visible")).toHaveCount(3);
});

test("The equipment card: Claude names the appliance, a correction goes on the shelf", async ({
  page,
}) => {
  await page.goto("/profile/add");
  await uploadPhoto(page);
  const card = page.getByRole("article");
  await expect(card).toContainText(
    fill(t.addEquipment.caption, { slot: "01", type: t.equipment.types.grinder }),
  );
  await expect(card).toContainText(fill(t.equipment.scale, { min: 0, max: 50, every: 10 }));

  await page.getByRole("button", { name: t.addCoffee.correct }).click();
  await page.getByLabel(t.addEquipment.brand).fill("Comandante");
  await page.getByLabel(t.addEquipment.model).fill("C40");
  await page.getByRole("button", { name: t.addEquipment.place }).click();

  await expect(page).toHaveURL(/\/profile$/);
  const shelf = page.getByRole("list", { name: t.profile.shelf });
  await expect(shelf).toContainText(
    fill(t.addEquipment.caption, { slot: "01", type: t.equipment.types.grinder }),
  );
  await expect(shelf).toContainText("Comandante C40");
  await expect(shelf).toContainText(fill(t.profile.free, { slot: "02" }));
});

test("The equipment card without a photo: typed by hand", async ({ page }) => {
  await page.goto("/profile/add");
  await page.getByRole("button", { name: t.addEquipment.noPhoto }).click();
  await page.getByLabel(t.addEquipment.type).selectOption("machine");
  await expect(page.getByText(t.addEquipment.scaleLegend)).toHaveCount(0);
  const place = page.getByRole("button", { name: t.addEquipment.place });
  await expect(place).toBeDisabled();
  await page.getByLabel(t.addEquipment.model).fill("Bambino");
  await place.click();
  await expect(page).toHaveURL(/\/profile$/);
  await expect(page.getByRole("list", { name: t.profile.shelf })).toContainText(
    fill(t.addEquipment.caption, { slot: "02", type: t.equipment.types.machine }),
  );
});
