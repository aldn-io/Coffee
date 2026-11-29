import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { SEED_USERS } from "../scripts/seed-ids";
import { newAccount, sessionFor } from "./accounts";
import { expectLabel, typeBarcode, uploadPhoto } from "./capture-helpers";
import { KNOWN_BARCODE } from "./routes";

/**
 * P4: L'étiquette (CODE / PHOTO / MANUEL) and Le cartel, end to end, as Lou: a brand-new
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
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Vide");
});

test("CODE: bad and unknown barcodes say so, a known one prints and goes on the dial", async ({
  page,
}) => {
  await typeBarcode(page, "4006381333932"); // wrong check digit
  await expect(page.getByRole("alert").filter({ hasText: "code-barres" })).toHaveText(
    "Ce code-barres n’est pas valide.",
  );

  await typeBarcode(page, "036000291452"); // valid UPC-A, not in the fake registry
  await expect(page.getByText("Ce code n’est pas dans le registre.")).toBeVisible();

  await typeBarcode(page, KNOWN_BARCODE);
  await expectLabel(page, "TROUVÉ DANS LE REGISTRE");
  await expectLabel(page, "Huila");
  await expectLabel(page, "N° 01");

  await page.getByRole("button", { name: "Ranger dans ma caféothèque" }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Huila");
  await expect(page.locator("[data-marker]")).toHaveCount(1);
});

test("the added coffee comes with a private starter recipe", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Lire la partition" }).click();
  await expect(page.getByText(/^Écrite par Lou/)).toBeVisible();
  await expect(page.getByText("3 ÉTAPES")).toBeVisible();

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

test("Mes partitions shows the starter recipe as a draft", async ({ page }) => {
  await page.goto("/partitions");
  await expect(page.getByRole("listitem")).toHaveCount(1);
  await expect(page.getByRole("listitem")).toContainText("Huila");
  await expect(page.getByRole("listitem")).toContainText("BROUILLON");
});

test("scanning a coffee already in the collection does not add it twice", async ({ page }) => {
  await typeBarcode(page, KNOWN_BARCODE);
  await expectLabel(page, "Huila");
  await page.getByRole("button", { name: "Ranger dans ma caféothèque" }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator("[data-marker]")).toHaveCount(1);
});

test("PHOTO: Claude reads the bag, the reading can be corrected by hand", async ({ page }) => {
  await page.goto("/ajouter");
  await page.getByRole("button", { name: "PHOTO", exact: true }).click();
  await uploadPhoto(page);
  await expectLabel(page, "LU SUR LE PAQUET");
  await expectLabel(page, "Sidamo");

  await page.getByRole("button", { name: "Ce n’est pas ça ? Corriger à la main" }).click();
  await expect(page.getByLabel("ORIGINE")).toHaveValue("Sidamo");
  await page.getByLabel("ORIGINE").fill("Sidamo Bensa");
  await expectLabel(page, "SAISI À LA MAIN");
  await expectLabel(page, "Sidamo Bensa");

  await page.getByRole("button", { name: "Ranger dans ma caféothèque" }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Sidamo Bensa");
  await expect(page.locator("[data-marker]")).toHaveCount(2);
});

test("MANUEL: the label prints once origin and country are filled", async ({ page }) => {
  await page.goto("/ajouter");
  await page.getByRole("button", { name: "MANUEL", exact: true }).click();
  const store = page.getByRole("button", { name: "Ranger dans ma caféothèque" });
  await expect(store).toBeDisabled();

  await page.getByLabel("ORIGINE").fill("Cerrado Mineiro");
  await expect(page.getByRole("article")).toHaveCount(0);
  await page.getByLabel("PAYS").fill("Brésil");
  await page.getByLabel("TORRÉFACTION").selectOption("foncée");
  await expectLabel(page, "Brésil · torréfacteur inconnu");
  await expect(store).toBeEnabled();

  await store.click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Cerrado Mineiro");
  await expect(page.locator("[data-marker]")).toHaveCount(3);
});

test("Le cartel: Claude names the appliance, a correction goes on the shelf", async ({ page }) => {
  await page.goto("/comptoir/ajouter");
  await uploadPhoto(page);
  const card = page.getByRole("article");
  await expect(card).toContainText("01 — MOULIN");
  await expect(card).toContainText("0–50, repères tous les 10");

  await page.getByRole("button", { name: "Ce n’est pas ça ? Corriger à la main" }).click();
  await page.getByLabel("Marque").fill("Comandante");
  await page.getByLabel("Modèle").fill("C40");
  await page.getByRole("button", { name: "Poser sur mon comptoir" }).click();

  await expect(page).toHaveURL(/\/comptoir$/);
  const shelf = page.getByRole("list", { name: "Mon matériel" });
  await expect(shelf).toContainText("01 — MOULIN");
  await expect(shelf).toContainText("Comandante C40");
  await expect(shelf).toContainText("02 — LIBRE");
});

test("Le cartel without a photo: typed by hand", async ({ page }) => {
  await page.goto("/comptoir/ajouter");
  await page.getByRole("button", { name: "Pas de photo ? Saisir à la main" }).click();
  await page.getByLabel("Type").selectOption("machine");
  await expect(page.getByText("Graduation du cadran")).toHaveCount(0);
  const place = page.getByRole("button", { name: "Poser sur mon comptoir" });
  await expect(place).toBeDisabled();
  await page.getByLabel("Modèle").fill("Bambino");
  await place.click();
  await expect(page).toHaveURL(/\/comptoir$/);
  await expect(page.getByRole("list", { name: "Mon matériel" })).toContainText("02 — MACHINE");
});
