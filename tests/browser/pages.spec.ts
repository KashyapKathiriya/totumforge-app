import { readFile } from "node:fs/promises";
import { degrees, PDFDocument } from "@cantoo/pdf-lib";
import type { Page } from "@playwright/test";
import { expect, open, test } from "./setup";

/** A PDF whose pages have different widths, so that a test can tell which ended up where. */
async function pdf(name: string, pages: number, password?: string) {
  const document = await PDFDocument.create();
  for (let i = 0; i < pages; i++) document.addPage([200 + i * 10, 300]).drawText(`Page ${i + 1}`, { x: 40, y: 150 });
  if (password) document.encrypt({ userPassword: password, ownerPassword: password });
  return { name, mimeType: "application/pdf", buffer: Buffer.from(await document.save()) };
}

async function add(page: Page, slug: string, ...files: Awaited<ReturnType<typeof pdf>>[]) {
  await open(page, `/tools/${slug}`);
  const choosing = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Choose files" }).click();
  await (await choosing).setFiles(files);
}

async function download(page: Page) {
  const waiting = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download", exact: true }).click();
  return PDFDocument.load(await readFile(await (await waiting).path()));
}

test("Organize PDF: move, turn and delete on the page pictures", async ({ page }) => {
  await add(page, "pdf-organizer", await pdf("report.pdf", 14));
  const pages = page.getByRole("list", { name: "Pages of report.pdf" }).getByRole("listitem");
  await expect(pages).toHaveCount(12);
  await expect(page.getByRole("img", { name: "Page 12", exact: true })).toBeVisible();
  await page.getByRole("button", { name: /Show more pages/ }).click();
  await expect(pages).toHaveCount(14);

  // From the keyboard, and twice in a row, so focus has to stay with the page.
  await page.getByRole("button", { name: "Move page 1 later" }).focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Enter");
  await expect(page.getByLabel("Page order")).toHaveValue("2, 3, 1, 4-14");
  await page.getByRole("button", { name: "Delete page 2" }).click();
  await expect(page.getByLabel("Delete pages")).toHaveValue("2");
  await page.getByRole("button", { name: "Turn page 3" }).click();

  await page.getByRole("button", { name: "Organize PDF pages" }).click();
  await expect(page.getByRole("list", { name: /Pages of .*\.pdf/ }).getByRole("listitem").first()).toBeVisible();
  const result = await download(page);
  expect(result.getPageCount()).toBe(13);
  expect(result.getPage(0).getWidth()).toBe(220);
  expect(result.getPage(0).getRotation()).toEqual(degrees(90));
  expect(result.getPage(1).getWidth()).toBe(200);
});

test("Extract PDF pages: mark pages by clicking them", async ({ page }) => {
  await add(page, "pdf-extract-pages", await pdf("report.pdf", 5));
  // Each mark is waited for, so that the next click starts from it. WebKit lost one without this.
  for (const [number, marked] of [[3, "true"], [4, "true"], [1, "false"]] as const) {
    const sheet = page.getByRole("button", { name: `Page ${number}`, exact: true });
    await sheet.click();
    await expect(sheet).toHaveAttribute("aria-pressed", marked);
  }
  await expect(page.getByLabel("Pages", { exact: true })).toHaveValue("3, 4");
  await expect(page.getByRole("button", { name: "Page 3", exact: true })).toHaveAttribute("aria-pressed", "true");
});

test("Merge PDF: a locked file asks for its password before the first run", async ({ page }) => {
  await add(page, "pdf-merge", await pdf("open.pdf", 2), await pdf("locked.pdf", 2, "plane"));
  await expect(page.getByRole("img", { name: "First page of open.pdf" })).toBeVisible();
  await expect(page.getByRole("img", { name: "locked.pdf is locked" })).toBeVisible();
  await page.getByLabel(/password.*locked\.pdf/i).fill("plane");
  await expect(page.getByRole("img", { name: "First page of locked.pdf" })).toBeVisible();
  await page.getByRole("button", { name: "Merge PDF", exact: true }).click();
  await expect(page.getByRole("list", { name: "Pages of merged.pdf" }).getByRole("listitem")).toHaveCount(4);
});
