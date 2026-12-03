import { defineConfig, devices } from "@playwright/test";

// Browser smoke tests for the whole desktop. Unit tests stay on `bun test`; these files end in .e2e.ts so Bun skips them.
export default defineConfig({
  testDir: "e2e",
  testMatch: "*.e2e.ts",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["list"]] : "list",
  use: {
    baseURL: "http://localhost:3100",
    trace: "off",
    // Cloud sandboxes ship Chromium at a fixed path; CI installs its own.
    launchOptions: process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {},
  },
  projects: [
    { name: "desktop", use: { viewport: { width: 1280, height: 800 } }, testIgnore: "*.mobile.e2e.ts" },
    { name: "mobile", use: { ...devices["Pixel 7"] }, testMatch: "*.mobile.e2e.ts" },
  ],
  webServer: {
    command: "bun src/index.ts",
    env: { PORT: "3100", SITE_URL: "http://localhost:3100" },
    url: "http://localhost:3100",
    reuseExistingServer: !process.env.CI,
  },
});
