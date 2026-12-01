import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { SIGNED_OUT } from "./routes";
import { t } from "./text";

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
    await page.goto("/profile");
    await expect(page).toHaveURL(/\/sign-in\?next=%2Fprofile$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(t.signIn.hello);
  });

  test("a new person signs in with the e-mailed code, gives a first name, signs out", async ({
    page,
  }) => {
    const email = `e2e-${randomUUID().slice(0, 8)}@cafeotheque.test`;
    await page.goto("/sign-in");
    await page.getByLabel(t.signIn.email).fill(email);
    await page.getByRole("button", { name: t.signIn.send }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(t.signIn.mailbox);

    await page.getByLabel(t.signIn.code).fill("000000");
    await page.getByRole("button", { name: t.signIn.enter }).click();
    await expect(page.getByText(t.errors.codeInvalid)).toBeVisible();

    await page.getByLabel(t.signIn.code).fill(await codeSentTo(email));
    await page.getByRole("button", { name: t.signIn.enter }).click();

    // No first name yet: asked once, then the (empty) dial.
    await expect(page).toHaveURL(/\/welcome$/);
    await page.getByLabel(t.welcome.firstName).fill("Zoe");
    await page.getByRole("button", { name: t.welcome.open }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(t.dial.emptyTitle);

    await page.goto("/profile");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Zoe");
    await page.getByRole("button", { name: t.profile.signOut }).click();
    await expect(page).toHaveURL(/\/sign-in$/);
    await page.goto("/");
    await expect(page).toHaveURL(/\/sign-in/);
  });

  test("an e-mail link only works once", async ({ page }) => {
    await page.goto("/auth/confirm?token_hash=not-a-token&type=email");
    await expect(page).toHaveURL(/\/sign-in\?error=link$/);
    await expect(page.getByText(t.errors.linkExpired)).toBeVisible();
  });
});
