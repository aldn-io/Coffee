import { defineConfig, devices } from "@playwright/test";
import base from "./playwright.config";

/**
 * `npm run record:transitions`: films every screen-to-screen transition on a production build
 * (fake capture, local Supabase) into recordings/transitions/ (e2e/transitions.record.ts).
 * One clip at a time, so recordings do not compete for the CPU.
 */
const PORT = 3200;
const DIST = ".next-e2e"; // its tsconfig is written by playwright.config.ts; dev builds use dev/

export default defineConfig({
  ...base,
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 300_000,
  reporter: "list",
  use: { ...base.use, baseURL: `http://localhost:${PORT}`, trace: "off" },
  projects: [
    { name: "setup", testMatch: /auth\.setup\.ts/ },
    {
      name: "record",
      dependencies: ["setup"],
      testMatch: /transitions\.record\.ts/,
      use: {
        ...devices["Pixel 7"],
        // The mockup's phone, at 1× so the capture itself costs little.
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 1,
        isMobile: true,
        hasTouch: true,
        locale: "fr-FR",
        storageState: "e2e/.auth/antonin.json",
      },
    },
  ],
  webServer: {
    command: `npm run build && npm run start -- -p ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: true,
    env: { CAPTURE_FAKE: "1", NEXT_DIST_DIR: DIST },
    timeout: 600_000,
  },
});
