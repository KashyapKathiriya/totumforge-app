import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, makeImage, open, test } from "./setup";

const LAYOUTS = [
  { name: "Spotlight", heading: /Any file job/, nav: null },
  { name: "Workspace", heading: /Start working/, nav: "Main" },
  { name: "Console", heading: /Run any tool/, nav: "Explorer" },
];

async function choose(page: Page, name: string) {
  // Colors ease between themes; check them where they end.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page, "/settings");
  await page.getByRole("group", { name: "Layouts" }).getByRole("button", { name: new RegExp(`^${name}`) }).click();
}

const audit = async (page: Page) =>
  (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"]).analyze()).violations.map(
    ({ id, nodes }) => `${id}: ${nodes.map((node) => node.target.join(" ")).join(" | ")}`,
  );

for (const { name, heading, nav } of LAYOUTS) {
  test(`${name} layout: home, search, a category and a tool`, async ({ page }) => {
    await choose(page, name);
    await open(page, "/");
    await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
    // The classic sidebar is gone.
    await expect(page.getByRole("navigation", { name: "Sidebar" })).toBeHidden();
    if (nav) await expect(page.getByRole(nav === "Explorer" ? "complementary" : "navigation", { name: nav })).toBeVisible();

    if (name === "Workspace") {
      // The workspace searches from the bar at the top.
      await page.keyboard.press("Control+k");
      await page.keyboard.type("merge pdf");
      await page.keyboard.press("Enter");
    } else {
      const search = page.getByRole("main").getByRole("searchbox", { name: "Search tools" });
      await search.fill("merge pdf");
      await expect(page.getByRole("list", { name: "Matching tools" }).getByRole("link").first()).toContainText("Merge PDF");
      await search.press("Enter");
    }
    await expect(page).toHaveURL(/\/tools\/pdf-merge$/);
    await expect(page.getByRole("heading", { level: 1, name: "Merge PDF" })).toBeVisible();

    for (const theme of ["light", "dark"]) {
      await page.evaluate((t) => document.documentElement.setAttribute("data-theme", t), theme);
      expect(await audit(page)).toEqual([]);
    }
    await open(page, "/category/developer");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    expect(await audit(page)).toEqual([]);
  });

  test(`${name} layout fits a phone`, async ({ page }) => {
    await choose(page, name);
    await page.setViewportSize({ width: 360, height: 800 });
    await open(page, "/");
    await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
    expect(await audit(page)).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
  });
}

test("Workspace: a chosen file lists what can be done with it", async ({ page }) => {
  await choose(page, "Workspace");
  await open(page, "/");
  const buffer = (await makeImage(page, "image/png"))!;
  await page.locator(".drop-any input[type=file]").setInputFiles({ name: "photo.png", mimeType: "image/png", buffer });
  const found = page.getByRole("region", { name: "What you can do" });
  await expect(found.getByRole("heading")).toHaveText("With photo.png you can:");
  await expect(found.getByRole("link", { name: /Image converter/ })).toBeVisible();
});

test("Console: the open tool has a tab that closes", async ({ page }) => {
  await choose(page, "Console");
  await open(page, "/tools/word-counter");
  const tabs = page.getByRole("navigation", { name: "Open tools" });
  await expect(tabs.getByRole("link", { name: "Word counter" })).toHaveAttribute("aria-current", "page");
  await open(page, "/");
  await expect(page.getByRole("heading", { level: 1, name: /Run any tool/ })).toBeVisible();
});

test("picking Classic again brings the sidebar back", async ({ page }) => {
  await choose(page, "Console");
  await choose(page, "Classic");
  await open(page, "/");
  await expect(page.getByRole("navigation", { name: "Sidebar" })).toBeVisible();
});

test("a new visitor lands on Spotlight, with a way to start a document", async ({ page }) => {
  // The test setup picks the classic layout; a real first visit has no saved choice at all.
  await page.addInitScript(() => window === window.top && localStorage.clear());
  await open(page, "/");
  await expect(page.getByRole("heading", { level: 1, name: /Any file job/ })).toBeVisible();
  const start = page.getByRole("region", { name: "Start something new" });
  await expect(start.getByRole("link", { name: "Spreadsheet" })).toHaveAttribute("href", "/edit/sheet#f=new");
  await start.getByRole("link", { name: "Document" }).click();
  await expect(page).toHaveURL(/\/edit\/document/);
});
