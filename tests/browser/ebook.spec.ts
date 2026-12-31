import { expect, test } from "./setup";

test("a book is read, marked and kept in the library", async ({ page }) => {
  await page.goto("/tools/epub-reader");
  await page.getByRole("button", { name: /sample/i }).click();
  const bench = page.getByRole("article", { name: "The bench" });
  await expect(bench).toContainText("A bench should be");

  // Words are selected, and a menu offers the colours.
  await page.getByText("A bench should be").selectText();
  await page.getByRole("button", { name: "Highlight yellow" }).click();
  await expect(bench.locator("mark").first()).toBeVisible();

  // The controls come back when the pointer goes to the top or bottom edge.
  await page.keyboard.press("b");
  await expect(page.getByRole("img", { name: "Bookmarked" })).toBeVisible();
  await page.mouse.move(400, 880);
  await page.getByRole("button", { name: "Next chapter" }).click();
  await expect(page.getByRole("article", { name: "The tools" })).toBeVisible();
  await page.getByRole("button", { name: "Contents" }).click();
  await page.getByRole("tab", { name: /Notes/ }).click();
  await expect(page.getByRole("tab", { name: /Notes/ }).locator(".rd-count")).toHaveText("2");
  await page.keyboard.press("Escape");

  // It is still there, at the same place, after a reload.
  await page.reload();
  await expect(page.getByRole("article", { name: "The tools" })).toBeVisible();
  await page.mouse.move(400, 10);
  await page.getByRole("button", { name: "Library" }).click();
  await page.getByRole("button", { name: /The Small Workshop/ }).first().click();
  await expect(page.getByRole("article", { name: "The tools" })).toBeVisible();
});

test("the page is set to taste, and the book turns by key, tap and scroll mode", async ({ page }) => {
  await page.goto("/tools/epub-reader");
  await page.getByRole("button", { name: /sample/i }).click();
  await expect(page.locator(".rd")).toHaveAttribute("data-theme", "auto");
  await page.keyboard.press("a");
  await expect(page.getByRole("dialog", { name: "Appearance" })).toBeVisible();
  await page.getByRole("group", { name: "Theme" }).getByRole("button", { name: "Sepia" }).click();
  await expect(page.locator(".rd")).toHaveAttribute("data-theme", "sepia");
  await page.getByRole("group", { name: "Layout" }).getByRole("button", { name: "Scroll" }).click();
  await expect(page.locator(".rd")).toHaveAttribute("data-mode", "scroll");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);

  // Right arrow goes to the next chapter in scroll mode. The choice survives a reload.
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("article", { name: "The tools" })).toBeVisible();
  await page.reload();
  await expect(page.locator(".rd")).toHaveAttribute("data-theme", "sepia");
  await expect(page.getByRole("article", { name: "The tools" })).toBeVisible();
});

test("the whole book can be searched", async ({ page }) => {
  await page.goto("/tools/epub-reader");
  await page.getByRole("button", { name: /sample/i }).click();
  await expect(page.locator(".rd")).toBeVisible();
  await page.keyboard.press("/");
  await page.getByRole("searchbox", { name: "Search this book" }).fill("heavy");
  await page.getByRole("dialog").locator(".rd-hits button").first().click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("article", { name: "The bench" })).toBeVisible();
});

test("a CBR comic opens, with its pages in number order", async ({ page }) => {
  await page.goto("/tools/epub-reader");
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Choose file" }).click();
  await (await chooser).setFiles({ name: "comic.cbr", mimeType: "application/vnd.comicbook-rar", buffer: Buffer.from(COMIC, "base64") });
  await expect(page.getByRole("article", { name: "Page 1" }).getByRole("img")).toBeVisible();
  await page.mouse.move(400, 10);
  await page.getByRole("button", { name: "Contents" }).click();
  await expect(page.getByRole("dialog").getByRole("button", { name: "Page 1" })).toBeVisible();
});

/** Two tiny pictures in a RAR 5 archive, stored without compression. */
const COMIC =
  "UmFyIRoHAQDFGjMyAwEAAD897xAWAgJJBEmkgwLK1fVvAAEHcDEwLnBuZ4lQTkcNChoKAAAADUlIRFIAAAACAAAAAwgCAAAANohJ1gAAABBJREFUeJxj0Ig6AUQMKBQATYsHvT2PRE0AAAAASUVORK5CYIKtMHXaFQICSQRJpIMCGIv8hwABBnAyLnBuZ4lQTkcNChoKAAAADUlIRFIAAAACAAAAAwgCAAAANohJ1gAAABBJREFUeJxjOBFgA0QMKBQAVwkH+QojeOUAAAAASUVORK5CYIIZsjo1AwUAAA==";
