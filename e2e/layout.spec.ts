import { expect, test, type Page } from "@playwright/test";
import { GUJI, GUJI_PLAY, GUJI_WRITE } from "./routes";

/**
 * Every screen at real phone sizes, not just the mockup's 390 × 844.
 * 375 × 548: iPhone SE in Safari (toolbars shown) · 360 × 640: small Android ·
 * 390 × 664: iPhone 13 in Safari · 390 × 844: the mockup · 430 × 932: large iPhone.
 */
const sizes = [
  { width: 375, height: 548 },
  { width: 360, height: 640 },
  { width: 390, height: 664 },
  { width: 390, height: 844 },
  { width: 430, height: 932 },
];

const routes = ["/", GUJI, GUJI_PLAY, GUJI_WRITE, "/ajouter", "/comptoir", "/comptoir/ajouter"];

async function box(page: Page, selector: string) {
  const el = page.locator(selector).first();
  await el.waitFor(); // screens stream in behind <Suspense>
  const b = await el.boundingBox();
  if (!b) throw new Error(`no box for ${selector}`);
  return { top: b.y, bottom: b.y + b.height, left: b.x, right: b.x + b.width };
}

for (const size of sizes) {
  test.describe(`${size.width} × ${size.height}`, () => {
    test.use({ viewport: size });

    test("no screen scrolls sideways, titles fit their line", async ({ page }) => {
      for (const route of routes) {
        await page.goto(route);
        await page.locator("h1").first().waitFor();
        await page.evaluate(() => document.fonts.ready);
        const { overflowX, h1 } = await page.evaluate(() => {
          const h = document.querySelector("h1");
          return {
            overflowX: document.documentElement.scrollWidth - innerWidth,
            // A visually hidden heading is 1 px wide by design.
            h1: h && !h.classList.contains("visually-hidden") ? h.scrollWidth - h.clientWidth : 0,
          };
        });
        expect(overflowX, `${route} scrolls sideways`).toBeLessThanOrEqual(0);
        expect(h1, `${route} title overflows`).toBeLessThanOrEqual(1);
      }
    });

    test("Le cadran: info, dial and nav pill do not overlap", async ({ page }) => {
      await page.goto("/");
      await page.locator("h1").first().waitFor(); // streamed in behind <Suspense>
      await page.evaluate(() => document.fonts.ready);
      const link = await box(page, "a:has-text('Lire la partition')");
      const zone = await box(page, "[role=group][aria-label^='Cadran']");
      const marker = await box(page, "[aria-pressed=true][data-marker]");
      const pill = await box(page, "nav[aria-label='Navigation principale']");
      expect(link.bottom).toBeLessThanOrEqual(zone.top);
      expect(marker.bottom).toBeLessThanOrEqual(pill.top);
      expect(pill.bottom).toBeLessThanOrEqual(size.height);
    });

    test("Jouer la partition: the slot is on screen and every step fits it", async ({ page }) => {
      await page.goto(GUJI_PLAY);
      const slot = await box(page, "[class*=slot][aria-hidden]");
      expect(slot.bottom).toBeLessThanOrEqual(size.height);
      const overflowing = await page
        .locator('[aria-label="Étapes de la partition"] li')
        .evaluateAll((lis) => lis.filter((li) => li.scrollHeight > li.clientHeight + 1).length);
      expect(overflowing).toBe(0);
      const header = await box(page, "h1");
      const cup = await box(page, "canvas");
      expect(cup.top).toBeGreaterThanOrEqual(size.height < 620 ? header.bottom : 0);
    });

    test("main actions are on screen without scrolling", async ({ page }) => {
      const checks: [string, string][] = [
        [GUJI, "a:has-text('Jouer la partition')"],
        ["/ajouter", "button:has-text('Ranger dans ma caféothèque')"],
        ["/comptoir/ajouter", "label:has-text('Prendre l’appareil en photo')"],
        ["/comptoir", "nav[aria-label='Navigation principale']"],
      ];
      for (const [route, selector] of checks) {
        await page.goto(route);
        await page.locator("h1").first().waitFor(); // streamed in behind <Suspense>
        await page.evaluate(() => document.fonts.ready);
        const b = await box(page, selector);
        expect(b.bottom, `${route}: ${selector}`).toBeLessThanOrEqual(size.height);
      }
    });
  });
}
