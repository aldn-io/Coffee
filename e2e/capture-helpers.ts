import { expect, type Page } from "@playwright/test";
import { KNOWN_BARCODE } from "./routes";
import { t } from "./text";

/** Add a coffee: type a barcode (the camera is unavailable in headless browsers) and wait for the label. */
export async function typeBarcode(page: Page, code = KNOWN_BARCODE) {
  if (!page.url().endsWith("/add")) await page.goto("/add");
  // Clicked before the page has hydrated (a busy dev server), the button does nothing: click
  // again until the field shows.
  const field = page.getByLabel(t.addCoffee.barcode);
  await expect(async () => {
    if (!(await field.isVisible())) {
      await page.getByRole("button", { name: t.addCoffee.typeCode }).click({ timeout: 2000 });
    }
    await expect(field).toBeVisible({ timeout: 2000 });
  }).toPass({ timeout: 20_000 });
  await field.fill(code);
  await page.getByRole("button", { name: t.addCoffee.ok, exact: true }).click();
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

/**
 * Gives the page a camera that films `code` as an EAN-13 barcode: drawn on a canvas, black bars
 * on white, so the real decoder (zxing) reads it. Call before the page loads.
 */
export async function fakeCamera(page: Page, code = KNOWN_BARCODE) {
  await page.addInitScript((digits: string) => {
    const L = ["0001101", "0011001", "0010011", "0111101", "0100011"];
    L.push("0110001", "0101111", "0111011", "0110111", "0001011");
    const R = L.map((p) => [...p].map((b) => (b === "0" ? "1" : "0")).join(""));
    const G = R.map((p) => [...p].reverse().join(""));
    const PARITY = ["LLLLLL", "LLGLGG", "LLGGLG", "LLGGGL", "LGLLGG"];
    PARITY.push("LGGLLG", "LGGGLL", "LGLGLG", "LGLGGL", "LGGLGL");
    const d = [...digits].map(Number);
    let bars = "101";
    for (let i = 1; i <= 6; i++) bars += (PARITY[d[0]][i - 1] === "L" ? L : G)[d[i]];
    bars += "01010";
    for (let i = 7; i <= 12; i++) bars += R[d[i]];
    bars += "101";

    // Made when the page asks for the camera, and put in the page (off screen): a canvas outside
    // the document sends no frames in a headless browser. Upright, as a phone's back camera films.
    function film() {
      const canvas = document.createElement("canvas");
      canvas.width = 480;
      canvas.height = 640;
      canvas.style.cssText = "position: fixed; left: -10000px; top: 0";
      document.body.append(canvas);
      const ctx = canvas.getContext("2d")!;
      const unit = 4;
      const left = (canvas.width - bars.length * unit) / 2;
      const draw = () => {
        ctx.fillStyle = "white";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = "black";
        [...bars].forEach((b, i) => b === "1" && ctx.fillRect(left + i * unit, 140, unit, 200));
        requestAnimationFrame(draw); // a canvas stream only sends frames when it is painted
      };
      draw();
      return canvas.captureStream(15);
    }
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: { getUserMedia: async () => film() },
    });
  }, code);
}
