import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { GUJI, GUJI_PLAY, GUJI_WRITE } from "./routes";

const routes = ["/", GUJI, GUJI_PLAY, GUJI_WRITE, "/ajouter", "/comptoir", "/comptoir/ajouter"];

test.describe("no axe violations", () => {
  for (const route of routes) {
    test(route, async ({ page }) => {
      await page.goto(route);
      await page.locator("h1").first().waitFor(); // screens stream in behind <Suspense>
      await page.evaluate(() => document.fonts.ready);
      const results = await new AxeBuilder({ page }).analyze();
      expect(
        results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(" | ")}`),
      ).toEqual([]);
    });
  }
});
