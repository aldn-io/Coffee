import { randomUUID } from "node:crypto";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { newAccount, signInPath } from "./accounts";
import { expectLabel, typeBarcode, uploadPhoto } from "./capture-helpers";
import { GUJI, GUJI_PLAY, GUJI_WRITE, SIGNED_OUT } from "./routes";

const routes = [
  "/",
  GUJI,
  GUJI_PLAY,
  GUJI_WRITE,
  "/ajouter",
  "/comptoir",
  "/comptoir/ajouter",
  "/partitions",
  "/cette-page-n-existe-pas",
];

async function expectNoViolations(page: Page) {
  await page.evaluate(() => document.fonts.ready);
  // Metadata streams in: right after an action, WebKit can briefly have no <title>.
  await expect(page).toHaveTitle(/\S/);
  // Let screen transitions and the label's printing settle: mid-animation, axe measures
  // text against whatever slides past it (the scan line loops forever, so it is skipped).
  await page.evaluate(() =>
    Promise.allSettled(
      document
        .getAnimations()
        .filter((a) => a.effect?.getComputedTiming().endTime !== Infinity)
        .map((a) => a.finished),
    ),
  );
  const results = await new AxeBuilder({ page }).analyze();
  expect(
    results.violations.map(
      (v) => `${v.id}: ${v.nodes.map((n) => `${n.html} — ${n.failureSummary}`).join(" | ")}`,
    ),
  ).toEqual([]);
}

test.describe("no axe violations", () => {
  for (const route of routes) {
    test(route, async ({ page }) => {
      await page.goto(route);
      await page.locator("h1").first().waitFor(); // screens stream in behind <Suspense>
      await expectNoViolations(page);
    });
  }
});

test.describe("no axe violations once something happened", () => {
  test("L'étiquette: a coffee found in the registry", async ({ page }) => {
    await typeBarcode(page);
    await expectLabel(page, "Huila");
    await expectNoViolations(page);
  });

  test("L'étiquette: MANUEL, empty form", async ({ page }) => {
    await page.goto("/ajouter");
    await page.getByRole("button", { name: "MANUEL", exact: true }).click();
    await page.getByRole("button", { name: "Ranger dans ma caféothèque" }).waitFor();
    await expectNoViolations(page);
  });

  test("L'étiquette: PHOTO, read from the bag", async ({ page }) => {
    await page.goto("/ajouter");
    await page.getByRole("button", { name: "PHOTO", exact: true }).click();
    await expectNoViolations(page);
    await uploadPhoto(page);
    await expectLabel(page, "LU SUR LE PAQUET");
    await expectNoViolations(page);
  });

  test("Le cartel: identified, then by hand", async ({ page }) => {
    await page.goto("/comptoir/ajouter");
    await uploadPhoto(page);
    await expect(page.getByRole("button", { name: "Poser sur mon comptoir" })).toBeEnabled();
    await expectNoViolations(page);
    await page.getByRole("button", { name: /Corriger à la main/ }).click();
    await expectNoViolations(page);
  });
});

test.describe("no axe violations, signed out", () => {
  test.use(SIGNED_OUT);

  test("La connexion: both steps", async ({ page }) => {
    await page.goto("/connexion");
    await page.locator("h1").waitFor();
    await expectNoViolations(page);

    await page.getByLabel("E-MAIL").fill(`e2e-a11y-${randomUUID().slice(0, 8)}@cafeotheque.test`);
    await page.getByRole("button", { name: "Recevoir un lien" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Ta boîte mail");
    await expectNoViolations(page);
  });

  test("La bienvenue: a first sign-in asks for a first name", async ({ page }) => {
    // A brand-new account, no first name yet.
    const { email } = await newAccount("a11y");
    await page.goto(await signInPath(email));
    await expect(page).toHaveURL(/\/bienvenue$/);
    await page.locator("h1").waitFor();
    await expectNoViolations(page);
  });
});
