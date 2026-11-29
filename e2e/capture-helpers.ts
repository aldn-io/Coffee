import { expect, type Page } from "@playwright/test";
import { KNOWN_BARCODE } from "./routes";

/** L'étiquette: type a barcode (the camera is unavailable in headless browsers) and wait for the label. */
export async function typeBarcode(page: Page, code = KNOWN_BARCODE) {
  if (!page.url().endsWith("/ajouter")) await page.goto("/ajouter");
  await page.getByRole("button", { name: "SAISIR LE CODE" }).click();
  await page.getByLabel("CODE-BARRES").fill(code);
  await page.getByRole("button", { name: "OK", exact: true }).click();
}

export async function expectLabel(page: Page, text: RegExp | string) {
  await expect(page.getByRole("article")).toContainText(text);
}

/** Picks the test photo once the page is interactive (the input stays disabled until then). */
export async function uploadPhoto(page: Page) {
  const input = page.locator("input[type=file]");
  await expect(input).toBeEnabled();
  await input.setInputFiles("e2e/fixtures/photo.jpg");
}
