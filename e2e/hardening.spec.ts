import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { admin, newAccount, signInPath } from "./accounts";
import { uploadPhoto } from "./capture-helpers";
import { SIGNED_OUT } from "./routes";

/** P5: error screens, « Mes partitions », the Claude call ceiling, headers and the manifest. */

test("a bad link shows Introuvable, with a way back to the dial", async ({ page }) => {
  const res = await page.goto("/cette-page-n-existe-pas");
  expect(res?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Introuvable");
  await page.getByRole("link", { name: "Retour au cadran" }).click();
  await expect(page).toHaveURL(/\/$/);
});

test("a recipe that does not exist is Introuvable too", async ({ page }) => {
  await page.goto("/partition/00000000-0000-4000-8000-000000000000");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Introuvable");
});

test("Mes partitions lists every recipe I wrote and opens them", async ({ page }) => {
  await page.goto("/comptoir");
  const row = page.getByRole("link", { name: /Mes partitions/ });
  const count = Number(/(\d+)/.exec((await row.textContent()) ?? "")?.[1]);
  expect(count).toBeGreaterThan(0);
  await row.click();

  await expect(page).toHaveURL(/\/partitions$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Partitions");
  await expect(page.getByText(`${count} PARTITIONS`, { exact: true })).toBeVisible();
  const recipes = page.getByRole("listitem").getByRole("link");
  await expect(recipes).toHaveCount(count);

  await recipes.first().click();
  await expect(page).toHaveURL(/\/partition\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("link", { name: "Jouer la partition" })).toBeVisible();
});

test("past 30 Claude calls in an hour, photos are refused and the form opens", async ({ page }) => {
  // A fresh account, so no other test shares its quota.
  const { email } = await newAccount("limit", "Max");

  // The ceiling lives in the database: calling the function directly cannot get round it.
  const { data: link, error } = await admin().auth.admin.generateLink({ type: "magiclink", email });
  if (error) throw error;
  const max = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    { auth: { persistSession: false } },
  );
  await max.auth.verifyOtp({ type: "magiclink", token_hash: link.properties.hashed_token });
  for (let i = 0; i < 30; i++) {
    const { data } = await max.rpc("take_capture_call", { p_kind: "bag" });
    expect(data, `call ${i + 1}`).toBe(true);
  }
  expect((await max.rpc("take_capture_call", { p_kind: "bag" })).data).toBe(false);
  // Nobody can read or forge the log.
  expect((await max.from("capture_calls").select("id")).error).not.toBeNull();

  // In the app: the photo is refused with a French message, and the form opens.
  await page.goto(await signInPath(email, "/comptoir/ajouter"));
  await expect(page).toHaveURL(/\/comptoir\/ajouter$/);
  await uploadPhoto(page);
  await expect(page.getByText(/Beaucoup de lectures en une heure/)).toBeVisible();
  await expect(page.getByLabel("Modèle")).toBeVisible();
});

test("a photo the browser cannot read, or a server that never answers, says so", async ({
  page,
}) => {
  await page.goto("/comptoir/ajouter");
  const input = page.locator("input[type=file]");
  await expect(input).toBeEnabled();
  await input.setInputFiles({
    name: "pas-une-photo.jpg",
    mimeType: "image/jpeg",
    buffer: Buffer.from("not an image"),
  });
  const alert = page.getByRole("alert").filter({ hasText: /\S/ });
  await expect(alert).toHaveText("Cette photo n’a pas pu être lue. Essaie une autre photo.");

  // Server Actions post to the page itself: drop them, as a lost connection would.
  await page.route("**/comptoir/ajouter", (route) =>
    route.request().method() === "POST" ? route.abort() : route.continue(),
  );
  await uploadPhoto(page);
  await expect(alert).toHaveText("Pas de réponse du serveur. Vérifie la connexion, puis réessaie.");
  await expect(page.getByText("Prendre l’appareil en photo")).toBeVisible();
});

test.describe("signed out", () => {
  test.use(SIGNED_OUT);

  test("security headers are on every response", async ({ request }) => {
    const res = await request.get("/connexion");
    const h = res.headers();
    expect(h["x-content-type-options"]).toBe("nosniff");
    expect(h["x-frame-options"]).toBe("DENY");
    expect(h["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    expect(h["content-security-policy"]).toContain("frame-ancestors 'none'");
    expect(h["permissions-policy"]).toContain("camera=(self)");
    expect(h["x-powered-by"]).toBeUndefined();
  });

  test("the app can be installed: manifest and icons load without a session", async ({
    request,
  }) => {
    const res = await request.get("/manifest.webmanifest");
    expect(res.ok()).toBe(true);
    const manifest = await res.json();
    expect(manifest).toMatchObject({ name: "Ma caféothèque", display: "standalone", lang: "fr" });
    for (const icon of manifest.icons as { src: string }[]) {
      const img = await request.get(icon.src);
      expect(img.headers()["content-type"], icon.src).toBe("image/png");
    }
  });
});
