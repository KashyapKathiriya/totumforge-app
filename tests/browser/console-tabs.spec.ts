import type { Page } from "@playwright/test";
import { expect, open, test } from "./setup";

/** A tool gets its own tab once it has run on something. */
async function use(page: Page, slug: string) {
  await open(page, `/tools/${slug}`);
  await page.getByRole("main").getByRole("textbox").first().fill("hello world");
  await expect(page.getByRole("navigation", { name: "Open tools" }).getByRole("link").nth(1)).toBeVisible();
  await page.waitForTimeout(800);
}

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page, "/settings");
  await page.getByRole("group", { name: "Layouts" }).getByRole("button", { name: /^Console/ }).click();
});

test("the X on a tool's tab closes it, and the tool beside it takes over", async ({ page }) => {
  const tabs = page.getByRole("navigation", { name: "Open tools" });
  await use(page, "case-converter");
  await use(page, "word-counter");
  await tabs.getByRole("button", { name: "Close Word counter" }).click();
  await expect(page).toHaveURL(/\/tools\/case-converter$/);
  await expect(tabs.getByRole("link", { name: "Word counter" })).toHaveCount(0);
});

test("closing the last tab goes back to the start", async ({ page }) => {
  const tabs = page.getByRole("navigation", { name: "Open tools" });
  await open(page, "/tools/image-resizer");
  await tabs.getByRole("button", { name: "Close Resize image" }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(tabs.getByRole("link", { name: "Resize image" })).toHaveCount(0);
});

test("a tab that is not on screen closes without leaving the page", async ({ page }) => {
  const tabs = page.getByRole("navigation", { name: "Open tools" });
  await use(page, "case-converter");
  await use(page, "word-counter");
  await tabs.getByRole("button", { name: "Close Case converter" }).click();
  await expect(page).toHaveURL(/\/tools\/word-counter$/);
  await expect(tabs.getByRole("link", { name: "Case converter" })).toHaveCount(0);
});

test("/ opens search, and so do the explorer's button and the status bar", async ({ page }) => {
  await open(page, "/tools/image-resizer");
  const dialog = page.getByRole("dialog");
  await page.locator("main").click({ position: { x: 5, y: 5 } });
  await page.keyboard.press("/");
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await page.getByRole("button", { name: /Find a tool/ }).click();
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await page.locator(".status-bar").getByRole("button", { name: /run a tool/ }).click();
  await expect(dialog).toBeVisible();
});

test("the Pin button and the explorer's groups answer", async ({ page }) => {
  await open(page, "/tools/image-resizer");
  await page.getByRole("button", { name: "Pin to bench" }).click();
  await expect(page.getByRole("button", { name: "Remove from bench" })).toBeVisible();
  const group = page.getByRole("complementary", { name: "Explorer" }).locator("summary", { hasText: "Developer" });
  await group.click();
  await expect(group.locator("xpath=..")).toHaveAttribute("open", "");
  await group.click();
  await expect(group.locator("xpath=..")).not.toHaveAttribute("open", "");
});
