import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const routes = [
  "/",
  "/partition/guji-1",
  "/partition/guji-1/jouer",
  "/partition/guji-1/ecrire",
  "/ajouter",
  "/comptoir",
  "/comptoir/ajouter",
];

test.describe("no axe violations", () => {
  for (const route of routes) {
    test(route, async ({ page }) => {
      await page.goto(route);
      await page.evaluate(() => document.fonts.ready);
      const results = await new AxeBuilder({ page }).analyze();
      expect(
        results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(" | ")}`),
      ).toEqual([]);
    });
  }
});
