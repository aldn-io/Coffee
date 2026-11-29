import { expect, test } from "@playwright/test";
import { GUJI, GUJI_PLAY, GUJI_WRITE } from "./routes";

/**
 * Each screen at 390 × 844 against the canvas render in design/screens/ (scripts/render-canvas.mjs).
 * Budgets are the share of pixels allowed to differ. Screens that intentionally depart from the
 * mockup get a wider budget and a reason.
 */
// Measured 2026-11-29 (share of pixels differing): Main 0.25 %, Minuteur 0.53 %,
// Equipement 0.36 %, Ajouter 1.31 %, Profil 1.33 %, Ecrire 2.12 %, Detail 3.39 %.
// Budgets ≈ 2× measured, at least 1 %, to absorb anti-aliasing between machines.
const screens: { route: string; ref: string; budget: number; why?: string }[] = [
  { route: "/", ref: "Main", budget: 0.01 },
  {
    route: GUJI,
    ref: "Detail",
    budget: 0.07,
    why: "compact summary replaces the step list (decision 1)",
  },
  { route: GUJI_PLAY, ref: "Minuteur", budget: 0.012 },
  {
    route: GUJI_WRITE,
    ref: "Ecrire",
    budget: 0.045,
    why: "placeholder uses --muted for contrast",
  },
  { route: "/ajouter", ref: "Ajouter", budget: 0.027 },
  { route: "/comptoir", ref: "Profil", budget: 0.027 },
  { route: "/comptoir/ajouter", ref: "Equipement", budget: 0.01 },
];

test.describe("screens match the canvas", () => {
  for (const s of screens) {
    test(`${s.ref} (${s.route})`, async ({ page }) => {
      await page.goto(s.route);
      await page.locator("h1").first().waitFor(); // screens stream in behind <Suspense>
      await page.evaluate(() => document.fonts.ready);
      // Freeze motion (steam loop, dial, label print) and hide the 3D cup: the canvas
      // reference has no cup (its three.js bundle is not part of the canvas files).
      await page.addStyleTag({
        content:
          "*,*::before,*::after{transition:none!important;animation:none!important}canvas{visibility:hidden!important}",
      });
      expect(await page.screenshot({ animations: "disabled" })).toMatchSnapshot(`${s.ref}.png`, {
        // VISUAL_REPORT=1 fails every screen to print its real diff ratio.
        maxDiffPixelRatio: process.env.VISUAL_REPORT ? 0 : s.budget,
      });
    });
  }
});
