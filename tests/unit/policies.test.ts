import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// A worker file in public/ that the website gives its own policy needs the same one in the apps.
describe("the apps' policies", () => {
  it("cover every worker file", () => {
    const rust = readFileSync("native/src-tauri/src/policy.rs", "utf8");
    const config = readFileSync("next.config.ts", "utf8");
    const workers = readdirSync("public").filter((name) => name.endsWith("-worker.js"));
    expect(workers.length).toBeGreaterThan(0);
    for (const name of workers) {
      expect(config).toContain(`source: "/${name}"`);
      expect(rust).toContain(`"/${name}" =>`);
    }
  });

  // A page in public/ is not one of the app's own, so the apps must not give it the policy of one.
  it("cover every page file", () => {
    const rust = readFileSync("native/src-tauri/src/policy.rs", "utf8");
    const pages = readdirSync("public").filter((name) => name.endsWith(".html"));
    expect(pages.length).toBeGreaterThan(0);
    for (const name of pages) expect(rust).toContain(`"/${name}" =>`);
  });
});
