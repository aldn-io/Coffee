import { expect, test } from "@playwright/test";
import { recipeId } from "../scripts/seed-ids";
import { typeBarcode } from "./capture-helpers";
import { GUJI, GUJI_PLAY, GUJI_WRITE } from "./routes";

test.describe("Le cadran", () => {
  test("arrows, keyboard and markers change the coffee", async ({ page }) => {
    await page.goto("/");
    const title = page.getByRole("heading", { level: 1 });
    await expect(title).toHaveText("Guji");

    await page.getByRole("button", { name: "Café suivant" }).click();
    await expect(title).toHaveText("Nyeri");

    await page.getByRole("button", { name: /^NY, choisir Nyeri/ }).focus();
    await page.keyboard.press("ArrowLeft");
    await expect(title).toHaveText("Guji");
    await expect(page.getByRole("button", { name: /^GU, choisir Guji/ })).toBeFocused();

    await page.getByRole("button", { name: /^HU, choisir Huila/ }).click();
    await expect(title).toHaveText("Huila");
  });

  test("turning the dial by hand snaps to the nearest coffee", async ({ page }) => {
    await page.goto("/");
    const title = page.getByRole("heading", { level: 1 });
    await expect(title).toHaveText("Guji"); // grind 14, dial at −98°

    // Drag right by 100 px: +35° → −63°, which is Cerrado's grind 9.
    const box = (await page.locator("[data-dragging]").boundingBox())!;
    const y = box.y + 120;
    await page.mouse.move(195, y);
    await page.mouse.down();
    for (let x = 195; x <= 295; x += 10) await page.mouse.move(x, y);
    await expect(page.locator("[data-dragging='true']")).toHaveCount(1);
    await page.mouse.up();
    await expect(title).toHaveText("Cerrado");
  });
});

test.describe("Jouer la partition", () => {
  test("scrolling moves the step, the light copy and the cup", async ({ page }) => {
    await page.goto(GUJI_PLAY);
    const list = page
      .getByRole("region", { name: "Étapes de la partition" })
      .or(page.locator('[aria-label="Étapes de la partition"]'));
    await expect(page.getByText("1/5")).toBeVisible();

    await expect(async () => {
      await list.evaluate((el) => el.scrollTo({ top: 522 }));
      await expect(page.getByText("3/5")).toBeVisible({ timeout: 300 });
    }).toPass();
    await expect(page.getByRole("img", { name: "Un fond de café dans la tasse" })).toBeVisible();

    const mirror = await page
      .locator("[class*=mirror]")
      .evaluate((el) => getComputedStyle(el).transform);
    expect(mirror).toBe("matrix(1, 0, 0, 1, 0, -522)");
  });

  test("a scroll that stops between two steps settles on one", async ({ page }) => {
    await page.goto(GUJI_PLAY);
    const list = page.locator('[aria-label="Étapes de la partition"]');
    // Wait for hydration: the step counter follows the scroll once the handler is attached.
    await expect(async () => {
      await list.evaluate((el) => el.scrollTo({ top: 261 }));
      await expect(page.getByText("2/5")).toBeVisible({ timeout: 300 });
    }).toPass();
    await list.evaluate((el) => {
      el.style.scrollSnapType = "none"; // exercise the JS fallback, as on browsers without snap
      el.scrollTo({ top: 400 });
    });
    await expect
      .poll(() => list.evaluate((el) => Math.round(el.scrollTop)), { timeout: 10_000 })
      .toBe(522);
  });
});

test.describe("Écrire ma partition", () => {
  test("adds, edits and reorders steps", async ({ page }) => {
    await page.goto(GUJI_WRITE);
    await page.getByRole("button", { name: "+ EXTRA" }).click();
    await page.keyboard.type("Un carré de chocolat");
    await page.getByRole("button", { name: /Ajouter une note/ }).click();
    await page.keyboard.type("Il fond pendant l’extraction");
    await page.getByRole("button", { name: "+ ÉTAPE" }).click();
    await page.keyboard.type("Remuer");

    await page.getByRole("button", { name: "Augmenter sortie" }).click();
    await expect(page.getByText("Stop à 37 g")).toBeVisible();
    await expect(page.getByText("RATIO 1:2,1")).toBeVisible();

    // Keyboard drag: « Remuer » one row up, above the extra.
    await page.getByRole("button", { name: "Déplacer « Remuer »" }).focus();
    // Each key waits for dnd-kit's announcement, as a screen-reader user would hear it.
    const live = page.locator("[id^=DndLiveRegion]");
    // Rows: grind, shot, the extra, « Remuer » (4th), stop.
    await page.keyboard.press("Space");
    await expect(live).toContainText("« Remuer » vers la position 4");
    await page.keyboard.press("ArrowUp");
    await expect(live).toContainText("« Remuer » vers la position 3");
    await page.keyboard.press("Space");
    await expect(live).toContainText("« Remuer » posée en position 3");
    await expect
      .poll(() =>
        page
          .getByRole("textbox", { name: /^(Étape|Extra)$/ })
          .evaluateAll((els) => els.map((e) => (e as HTMLInputElement).value)),
      )
      .toEqual(["Remuer", "Un carré de chocolat"]);

    await page.getByRole("button", { name: "Supprimer « Remuer »" }).click();
    await expect(page.getByRole("textbox", { name: "Étape" })).toHaveCount(0);
  });
});

test.describe("motion", () => {
  test("the label prints out of the slot", async ({ page }) => {
    await typeBarcode(page);
    const name = await page
      .getByRole("article")
      .evaluate((el) => getComputedStyle(el).animationName);
    expect(name).toMatch(/(^|_)print$/); // CSS Modules prefix keyframe names
  });

  test("a manual label prints once, when origin and country are first filled", async ({ page }) => {
    await page.goto("/ajouter");
    await page.getByRole("button", { name: "MANUEL", exact: true }).click();
    await page.getByLabel("ORIGINE").fill("Cerrado Mineiro");
    await page.getByLabel("PAYS").fill("Brésil");
    const label = page.getByRole("article");
    expect(await label.evaluate((el) => getComputedStyle(el).animationName)).toMatch(/(^|_)print$/);

    // Typing on edits the printed label in place: same element, no second print.
    await label.evaluate((el) => el.setAttribute("data-probe", ""));
    await page.getByLabel("TORRÉFACTEUR").fill("Brûlerie");
    await expect(label).toContainText("Brûlerie");
    await expect(label).toHaveAttribute("data-probe", "");
  });

  test("reduced motion: no dial spin, label fades, no steam loop", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    const dial = page.locator("[data-dragging]");
    expect(await dial.evaluate((el) => getComputedStyle(el).transitionDuration)).toBe("0s");

    await typeBarcode(page);
    expect(
      await page.getByRole("article").evaluate((el) => getComputedStyle(el).animationName),
    ).toMatch(/(^|_)print-fade$/);

    await page.goto(GUJI_PLAY);
    const steam = page.locator("svg path[class*=rise]").first();
    expect(await steam.evaluate((el) => getComputedStyle(el).animationName)).toBe("none");
  });
});

test.describe("the dial lifts away to L'étiquette", () => {
  test("it rises off the top over the black page, and drops back in on ✕", async ({
    page,
    browserName,
  }) => {
    test.skip(browserName !== "chromium", "view-transition pseudo-elements are read via Chromium");
    await page.goto("/", { waitUntil: "networkidle" });

    // Names of the CSS animations run on view-transition pseudo-elements, as « pseudo: name ».
    const watch = () =>
      page.evaluate(
        () =>
          new Promise<string[]>((resolve) => {
            const seen = new Set<string>();
            const t0 = performance.now();
            const tick = () => {
              for (const a of document.getAnimations()) {
                const pe = (a.effect as KeyframeEffect | null)?.pseudoElement;
                if (pe?.startsWith("::view-transition") && a instanceof CSSAnimation) {
                  seen.add(
                    `${pe.replace(/\(.*\)/, (m) => (m.includes("dial") ? m : "(page)"))}: ${a.animationName}`,
                  );
                }
              }
              if (performance.now() - t0 < 1200) requestAnimationFrame(tick);
              else resolve([...seen]);
            };
            tick();
          }),
      );

    let seen = watch();
    await page.getByRole("link", { name: "Scanner un café" }).click();
    await expect(page).toHaveURL(/\/ajouter$/);
    expect(await seen).toEqual(
      expect.arrayContaining([
        "::view-transition-old(dial): vt-lift",
        "::view-transition-new(page): vt-reveal-below",
      ]),
    );

    seen = watch();
    await page.getByRole("link", { name: "Fermer" }).click();
    await expect(page).toHaveURL(/\/$/);
    expect(await seen).toEqual(
      expect.arrayContaining([
        "::view-transition-new(dial): vt-lift",
        "::view-transition-new(page): vt-reveal-above",
      ]),
    );
  });
});

test.describe("screen transitions", () => {
  test.skip(!process.env.CI, "prefetching, which the morphs rely on, only runs in production");

  test("the title morphs from the dial to the sheet", async ({ page, browserName }) => {
    test.skip(browserName !== "chromium", "view-transition pseudo-elements are read via Chromium");
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("/", { waitUntil: "networkidle" });

    const seen = page.evaluate(
      () =>
        new Promise<string[]>((resolve) => {
          const names = new Set<string>();
          const t0 = performance.now();
          const tick = () => {
            for (const a of document.getAnimations()) {
              const pe = (a.effect as KeyframeEffect | null)?.pseudoElement;
              if (pe?.startsWith("::view-transition-group")) names.add(pe);
            }
            if (performance.now() - t0 < 1000) requestAnimationFrame(tick);
            else resolve([...names]);
          };
          tick();
        }),
    );
    await page.getByRole("link", { name: "Lire la partition" }).click();
    await expect(page).toHaveURL(new RegExp(`${GUJI}$`));
    expect(await seen).toContain(`::view-transition-group(title-${recipeId("guji-1")})`);
    expect(errors).toEqual([]);
  });
});
