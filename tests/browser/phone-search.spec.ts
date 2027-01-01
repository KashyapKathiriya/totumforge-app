import AxeBuilder from "@axe-core/playwright";
import { expect, open, test } from "./setup";

test.use({ viewport: { width: 390, height: 844 } });

test("search opens as a full-width sheet with scope chips, and closes with Escape or its button", async ({ page }) => {
  await open(page, "/tools");
  await page
    .getByRole("button", { name: /search/i })
    .first()
    .click();
  const sheet = page.getByRole("dialog", { name: "Search" });
  await expect(sheet).toBeVisible();
  const box = (await sheet.boundingBox())!;
  expect(box.x).toBe(0);
  expect(Math.round(box.width)).toBe(390);
  const scopes = sheet.getByRole("group", { name: "Search in" });
  await expect(scopes.getByRole("button", { name: "Pages and settings" })).toBeVisible();
  // Every result row is a comfortable touch target.
  for (const row of await sheet.getByRole("option").all()) expect((await row.boundingBox())!.height).toBeGreaterThanOrEqual(48);
  await scopes.getByRole("button", { name: "Tools" }).click();
  await expect(sheet.getByRole("group", { name: "Categories" })).toHaveCount(0);
  await scopes.getByRole("button", { name: "Pages and settings" }).click();
  await expect(sheet.getByRole("group", { name: "Categories" })).toBeVisible();
  expect(
    await new AxeBuilder({ page })
      .include('[role="dialog"]')
      .analyze()
      .then((r) => r.violations.map((v) => v.id)),
  ).toEqual([]);
  // The same key press that Android's Back sends to the open dialog (src/platform/back.ts).
  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();
  await page
    .getByRole("button", { name: /search/i })
    .first()
    .click();
  await sheet.getByRole("button", { name: "Close search" }).click();
  await expect(sheet).toBeHidden();
});

test("hiding a category removes it from the lists, search still finds it, and Settings brings it back", async ({ page }) => {
  await open(page, "/settings");
  await page.getByRole("list", { name: "Categories" }).getByRole("switch", { name: "Security" }).click();
  await open(page, "/tools");
  // The footer keeps every category, as a site map. The lists you browse do not.
  await expect(page.getByRole("main").getByRole("link", { name: /^Security\b/ })).toHaveCount(0);
  await page.getByRole("searchbox", { name: "Filter tools" }).fill("password generator");
  await expect(page.getByRole("link", { name: /Password generator/ }).first()).toBeVisible();
  await open(page, "/settings");
  await page.getByRole("list", { name: "Categories" }).getByRole("switch", { name: "Security" }).click();
  await open(page, "/tools");
  await expect(
    page
      .getByRole("main")
      .getByRole("link", { name: /^Security\b/ })
      .first(),
  ).toBeVisible();
});

test("a tool can be hidden from search on its own page and shown again in Settings", async ({ page }) => {
  await open(page, "/tools/word-counter");
  await page
    .getByRole("button", { name: /search/i })
    .first()
    .click();
  await page.getByRole("combobox", { name: "Search" }).fill("hide word counter");
  await page.getByRole("option", { name: /Hide Word counter from lists/ }).click();
  await open(page, "/category/text");
  await expect(page.getByRole("link", { name: /^Word counter/ })).toHaveCount(0);
  await open(page, "/settings");
  await page.getByRole("button", { name: "Show Word counter again" }).click();
  await open(page, "/category/text");
  await expect(page.getByRole("link", { name: /Word counter/ }).first()).toBeVisible();
});

test("settings search narrows the sections and says when nothing matches", async ({ page }) => {
  await open(page, "/settings");
  const search = page.getByRole("searchbox", { name: "Search settings" });
  await search.fill("backup");
  await expect(page.getByRole("heading", { name: "History and data" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Appearance" })).toHaveCount(0);
  await search.fill("zzzz");
  await expect(page.getByText("No setting matches")).toBeVisible();
  await page.getByRole("button", { name: "Clear search" }).click();
  await expect(page.getByRole("heading", { name: "Appearance" })).toBeVisible();
});
