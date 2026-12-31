import { expect, open, test } from "./setup";

// A real browser window keeps a scroll bar of its own; the test browser hides it unless asked.
test.use({ launchOptions: { ignoreDefaultArgs: ["--hide-scrollbars"] }, viewport: { width: 1536, height: 736 }, deviceScaleFactor: 1.25 });

async function spotlight(page: import("@playwright/test").Page, scheme: "light" | "dark") {
  await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
  await open(page, "/settings");
  await page
    .getByRole("group", { name: "Layouts" })
    .getByRole("button", { name: /^Spotlight/ })
    .click();
  await open(page, "/");
  await expect(page.getByRole("heading", { level: 1, name: /Any file job/ })).toBeVisible();
}

const where = (page: import("@playwright/test").Page) =>
  page.evaluate(() => {
    const bar = document.querySelector(".topbar")!.getBoundingClientRect();
    const hero = document.querySelector(".spot-hero h1")!.getBoundingClientRect();
    return {
      barTop: bar.top,
      barHeight: bar.height,
      heroTop: hero.top,
      heroLeft: hero.left,
      scrollY: window.scrollY,
    };
  });

for (const scheme of ["light", "dark"] as const) {
  test(`the home page stays put when the search palette opens and closes (${scheme})`, async ({ page }) => {
    await spotlight(page, scheme);
    const before = await where(page);
    expect(before.barHeight).toBeGreaterThan(60);

    await page.keyboard.press("Control+k");
    await expect(page.getByRole("dialog", { name: "Search" })).toBeVisible();
    expect(await where(page)).toEqual(before);

    // The page behind is dimmed enough to look out of reach.
    const veil = await page.locator(".dialog-overlay").evaluate((el) => getComputedStyle(el).backgroundColor);
    const alpha = Number(/rgba?\([^)]*?,\s*([\d.]+)\)|\/\s*([\d.]+)\)/.exec(veil)?.slice(1).find(Boolean) ?? 1);
    expect(alpha, veil).toBeGreaterThanOrEqual(scheme === "dark" ? 0.55 : 0.35);

    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog", { name: "Search" })).toBeHidden();
    expect(await where(page)).toEqual(before);
  });
}

test("Spotlight's home has one search box, and the bar keeps its room", async ({ page }) => {
  await spotlight(page, "light");
  await expect(page.getByRole("searchbox", { name: "Search tools" })).toBeVisible();
  await expect(page.locator(".topbar .search-button")).toBeHidden();
  // Another page keeps the bar's search.
  await open(page, "/tools");
  await expect(page.locator(".topbar .search-button")).toBeVisible();
});

test("the top bar keeps its links left and its tools at the right edge of the page", async ({ page }) => {
  for (const width of [1280, 1440, 1920]) {
    await page.setViewportSize({ width, height: 800 });
    await spotlight(page, "light");
    const edges = await page.evaluate(() => {
      const box = (selector: string) => document.querySelector(selector)!.getBoundingClientRect();
      const page = document.querySelector(".spot-browse")!.getBoundingClientRect();
      return { logo: box(".topbar .logo").left, row: box(".topbar > .row").right, pageLeft: page.left, pageRight: page.right };
    });
    expect(Math.abs(edges.logo - edges.pageLeft), `logo at ${width}`).toBeLessThanOrEqual(1);
    expect(Math.abs(edges.row - edges.pageRight), `tools at ${width}`).toBeLessThanOrEqual(1);
  }
});
