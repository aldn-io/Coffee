import { expect, test } from "@playwright/test";
import { expectLabel, fakeCamera } from "./capture-helpers";
import { KNOWN_BARCODE } from "./routes";
import { fakes, fill, t } from "./text";

/** The camera, with a fake one that films a barcode (capture-helpers.ts). */
test("the camera fades in, then a read code is shown clearly before its label prints", async ({
  page,
}) => {
  await fakeCamera(page);
  await page.goto("/add");

  // The picture appears once it has settled, filling the viewfinder edge to edge although the
  // camera films upright (iOS draws a camera <video> letterboxed at first: the page shows a canvas).
  const picture = page.locator("video + canvas");
  await expect(picture).toHaveCSS("opacity", "1");
  const corners = await picture.evaluate((c: HTMLCanvasElement) => {
    const ctx = c.getContext("2d")!;
    const at = (x: number, y: number) => ctx.getImageData(x, y, 1, 1).data[3];
    return [at(0, 0), at(c.width - 1, 0), at(0, c.height - 1), at(c.width - 1, c.height - 1)];
  });
  expect(corners).toEqual([255, 255, 255, 255]);

  // Read: the picture holds still under the code, said aloud too.
  await expect(page.getByText(t.addCoffee.codeRead)).toBeVisible();
  await expect(page.locator("video")).toHaveJSProperty("paused", true);
  await expect(page.getByRole("status")).toContainText(
    fill(t.addCoffee.codeReadAloud, { code: KNOWN_BARCODE }),
  );
  await expectLabel(page, fakes.registry.region);

  // Then the picture goes on, and the same code still in view is not read again.
  await expect(page.getByText(t.addCoffee.codeRead)).toBeHidden();
  await expect(page.locator("video")).toHaveJSProperty("paused", false);
  await page.waitForTimeout(1500);
  await expect(page.getByText(t.addCoffee.codeRead)).toBeHidden();
});
