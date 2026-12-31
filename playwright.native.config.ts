import { defineConfig, devices } from "@playwright/test";

// A short check of the static export that the apps bundle. Run pnpm build:native first.
const chrome = process.env.CHROME ? { channel: "chrome" } : {};

export default defineConfig({
  testDir: "tests/native",
  use: { baseURL: "http://localhost:3200", trace: "retain-on-failure", serviceWorkers: "block" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"], ...chrome } }],
  webServer: { command: "node scripts/serve-export.mjs 3200", url: "http://localhost:3200", reuseExistingServer: false },
});
