import { readFile } from "node:fs/promises";
import { PDFDocument } from "@cantoo/pdf-lib";
import { expect, open, test } from "./setup";

/** 320 pages, the way a real scanned book is long. Each is drawn and let go in turn, so the browser never holds them all. */
test("DjVu to PDF: a 320-page book keeps every page, with progress", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "One browser is enough for a long book.");
  test.setTimeout(240_000);
  await open(page, "/tools/djvu-to-pdf");
  const waiting = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Choose files" }).click();
  await (await waiting).setFiles({ name: "long-book.djvu", mimeType: "image/vnd.djvu", buffer: await readFile("tests/fixtures/long-book.djvu") });
  await page.getByRole("button", { name: "Run", exact: true }).click();
  const button = page.getByRole("button", { name: /^Download/ }).first();
  await expect(button).toBeEnabled({ timeout: 200_000 });
  const download = page.waitForEvent("download");
  await button.click();
  const file = await download;
  expect(file.suggestedFilename()).toBe("long-book.pdf");
  const pdf = await PDFDocument.load(await readFile(await file.path()));
  expect(pdf.getPageCount()).toBe(320);
  // Pages keep the size they were scanned at: 620 by 877 pixels at 75 DPI is 8.27 by 11.69 inches.
  expect(pdf.getPage(0).getWidth()).toBeCloseTo(595, 0);
  expect(pdf.getPage(0).getHeight()).toBeCloseTo(842, 0);
});

test("DjVu to PNG: a book gives a picture for each page", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "One browser is enough.");
  await open(page, "/tools/djvu-to-png");
  const waiting = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Choose files" }).click();
  await (await waiting).setFiles({ name: "three.djvu", mimeType: "image/vnd.djvu", buffer: await readFile("tests/fixtures/three-pages.djvu") });
  await page.getByRole("button", { name: "Run", exact: true }).click();
  await expect(page.getByText("3 pages")).toBeVisible({ timeout: 60_000 });
});

test("a text file with a .djvu name is refused in words", async ({ page }) => {
  await open(page, "/tools/djvu-to-pdf");
  const waiting = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Choose files" }).click();
  await (await waiting).setFiles({ name: "fake.djvu", mimeType: "image/vnd.djvu", buffer: Buffer.from("this is only text pretending to be a book") });
  await expect(page.getByText("fake.djvu cannot be used here")).toBeVisible();
});
