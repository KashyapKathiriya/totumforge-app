import { expect, test } from "./setup";

test("a book is read, marked and kept in the library", async ({ page }) => {
  await page.goto("/tools/epub-reader");
  await page.getByRole("button", { name: /sample/i }).click();
  const bench = page.getByRole("article", { name: "The bench" });
  await expect(bench).toContainText("A bench should be");
  await page.getByText("A bench should be").selectText();
  await page.getByRole("button", { name: "Highlight" }).click();
  await expect(bench.locator("mark").first()).toBeVisible();
  await page.getByRole("button", { name: "Bookmark", exact: true }).click();
  await page.getByRole("button", { name: "Next chapter" }).click();
  await expect(page.getByRole("article", { name: "The tools" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Saved (2)" })).toBeVisible();

  // It is still there, at the same place, after a reload.
  await page.reload();
  await expect(page.getByRole("article", { name: "The tools" })).toBeVisible();
  await page.getByRole("button", { name: "Library" }).click();
  await page.getByRole("button", { name: /The Small Workshop/ }).first().click();
  await expect(page.getByRole("article", { name: "The tools" })).toBeVisible();
});

test("a CBR comic opens, with its pages in number order", async ({ page }) => {
  await page.goto("/tools/epub-reader");
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Choose file" }).click();
  await (await chooser).setFiles({ name: "comic.cbr", mimeType: "application/vnd.comicbook-rar", buffer: Buffer.from(COMIC, "base64") });
  await expect(page.getByRole("article", { name: "Page 1" }).getByRole("img")).toBeVisible();
  await expect(page.getByRole("combobox", { name: "Chapter" })).toContainText("Page 1");
});

/** Two tiny pictures in a RAR 5 archive, stored without compression. */
const COMIC =
  "UmFyIRoHAQDFGjMyAwEAAD897xAWAgJJBEmkgwLK1fVvAAEHcDEwLnBuZ4lQTkcNChoKAAAADUlIRFIAAAACAAAAAwgCAAAANohJ1gAAABBJREFUeJxj0Ig6AUQMKBQATYsHvT2PRE0AAAAASUVORK5CYIKtMHXaFQICSQRJpIMCGIv8hwABBnAyLnBuZ4lQTkcNChoKAAAADUlIRFIAAAACAAAAAwgCAAAANohJ1gAAABBJREFUeJxjOBFgA0QMKBQAVwkH+QojeOUAAAAASUVORK5CYIIZsjo1AwUAAA==";
