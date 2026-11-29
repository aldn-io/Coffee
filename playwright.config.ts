import { defineConfig, devices } from "@playwright/test";

// E2E_PORT=3000 reuses a dev server you already have running.
const PORT = Number(process.env.E2E_PORT ?? 3100);
const isCI = !!process.env.CI;

/**
 * E2E + visual checks at the mockup's size (390 × 844).
 * Locally reuses a running dev server; in CI runs the production build
 * (run `npm run build` first).
 */
export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  reporter: isCI ? [["github"], ["html", { open: "never" }]] : "list",
  // Visual references are the canvas renders (scripts/render-canvas.mjs), never written by tests.
  snapshotPathTemplate: "design/screens/{arg}{ext}",
  updateSnapshots: "none",
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "mobile-chromium",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 2,
        isMobile: true,
        hasTouch: true,
        locale: "fr-FR",
      },
    },
    // Safari engine at iPhone size. Runs in CI; locally set E2E_WEBKIT=1 once the system
    // libraries are installed (`sudo npx playwright install-deps webkit`).
    ...(isCI || process.env.E2E_WEBKIT
      ? [
          {
            name: "mobile-webkit",
            // Visual references are Chromium renders of the canvas.
            testIgnore: /visual\.spec\.ts/,
            // Interaction tests assume the mockup's 390 × 844; layout.spec.ts sets its own phone
            // sizes (incl. iPhone 13 Safari's real 390 × 664), so it also covers WebKit there.
            use: {
              ...devices["iPhone 13"],
              viewport: { width: 390, height: 844 },
              locale: "fr-FR",
            },
          },
        ]
      : []),
  ],
  webServer: {
    command: isCI ? `npm run start -- -p ${PORT}` : `npm run dev -- -p ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !isCI,
    timeout: 120_000,
  },
});
