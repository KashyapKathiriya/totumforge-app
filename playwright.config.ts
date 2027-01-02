import { defineConfig, devices } from "@playwright/test";

// CHROME=1 uses the installed Google Chrome, for machines that cannot download Playwright's browsers.
const chrome = process.env.CHROME ? { channel: "chrome" } : {};

export default defineConfig({
  testDir: "tests/browser",
  fullyParallel: true,
  workers: 2,
  timeout: 45_000,
  // On a busy machine, a first load can take longer than the usual 5 seconds.
  expect: { timeout: 10_000 },
  use: { baseURL: "http://localhost:3100", viewport: { width: 1440, height: 900 }, trace: "retain-on-failure", serviceWorkers: "block" },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 }, ...chrome } },
    { name: "firefox", use: { ...devices["Desktop Firefox"], viewport: { width: 1440, height: 900 } } },
    { name: "webkit", use: { ...devices["Desktop Safari"], viewport: { width: 1440, height: 900 } } },
  ],
  webServer: { command: "pnpm build && node scripts/serve-collab.mjs -p 3100", url: "http://localhost:3100", reuseExistingServer: true, timeout: 180_000 },
});
