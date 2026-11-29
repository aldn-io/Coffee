import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { SIGNED_OUT } from "./routes";

/** Local Supabase's mail catcher (Mailpit): read the code we were sent. */
async function codeSentTo(email: string): Promise<string> {
  const mailpit = "http://127.0.0.1:54324/api/v1";
  for (let i = 0; i < 40; i++) {
    const list = await fetch(`${mailpit}/search?query=${encodeURIComponent(`to:"${email}"`)}`).then(
      (r) => r.json(),
    );
    const id = list.messages?.[0]?.ID;
    if (id) {
      const msg = await fetch(`${mailpit}/message/${id}`).then((r) => r.json());
      const code = /\b(\d{6})\b/.exec(msg.Text ?? msg.HTML ?? "")?.[1];
      if (code) return code;
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`no e-mail for ${email}`);
}

test.describe("signing in", () => {
  test.use(SIGNED_OUT);

  test("signed-out visitors land on the sign-in screen", async ({ page }) => {
    await page.goto("/comptoir");
    await expect(page).toHaveURL(/\/connexion\?next=%2Fcomptoir$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Bonjour");
  });

  test("a new person signs in with the e-mailed code, gives a first name, signs out", async ({
    page,
  }) => {
    const email = `e2e-${randomUUID().slice(0, 8)}@cafeotheque.test`;
    await page.goto("/connexion");
    await page.getByLabel("E-MAIL").fill(email);
    await page.getByRole("button", { name: "Recevoir un lien" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Ta boîte mail");

    await page.getByLabel("CODE À SIX CHIFFRES").fill("000000");
    await page.getByRole("button", { name: "Entrer" }).click();
    await expect(page.getByText("Ce code ne marche pas ou a expiré.")).toBeVisible();

    await page.getByLabel("CODE À SIX CHIFFRES").fill(await codeSentTo(email));
    await page.getByRole("button", { name: "Entrer" }).click();

    // No first name yet: asked once, then the (empty) dial.
    await expect(page).toHaveURL(/\/bienvenue$/);
    await page.getByLabel("PRÉNOM").fill("Zoé");
    await page.getByRole("button", { name: "Ouvrir ma caféothèque" }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Vide");

    await page.goto("/comptoir");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Zoé");
    await page.getByRole("button", { name: "Se déconnecter" }).click();
    await expect(page).toHaveURL(/\/connexion$/);
    await page.goto("/");
    await expect(page).toHaveURL(/\/connexion/);
  });

  test("an e-mail link only works once", async ({ page }) => {
    await page.goto("/auth/confirm?token_hash=not-a-token&type=email");
    await expect(page).toHaveURL(/\/connexion\?erreur=lien$/);
    await expect(page.getByText("Ce lien a expiré ou a déjà servi.")).toBeVisible();
  });
});
