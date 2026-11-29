import { execFileSync } from "node:child_process";
import { test as setup } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { SEED_USERS, type SeedUser } from "../scripts/seed-ids";

/**
 * Runs before the browser projects: seeds the local database, then signs in each seed user
 * through the app's own e-mail link route and saves the session (e2e/.auth/<user>.json).
 */
setup("seed the local database", () => {
  execFileSync("node", ["--env-file=.env.local", "scripts/seed.ts"], { stdio: "pipe" });
});

for (const key of Object.keys(SEED_USERS) as SeedUser[]) {
  setup(`sign in ${key}`, async ({ page }) => {
    const admin = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SECRET_KEY!,
      { auth: { persistSession: false } },
    );
    const { data, error } = await admin.auth.admin.generateLink({
      type: "magiclink",
      email: SEED_USERS[key].email,
    });
    if (error) throw error;
    await page.goto(`/auth/confirm?token_hash=${data.properties.hashed_token}&type=magiclink`);
    await page.waitForURL((url) => url.pathname === "/");
    await page.context().storageState({ path: `e2e/.auth/${key}.json` });
  });
}
