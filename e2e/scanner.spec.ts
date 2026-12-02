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

  // The picture appears once it has settled, never at its own size first.
  await expect(page.locator("video")).toHaveCSS("opacity", "1");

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
