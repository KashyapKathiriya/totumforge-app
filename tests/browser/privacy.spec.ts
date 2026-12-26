import type { Page, Request } from "@playwright/test";
import { PDFDocument } from "@cantoo/pdf-lib";
import { expect, mainInput, makeImage, open, output, test } from "./setup";

const MARK = "zqcanary7351";

/** Records what the page asks for from now on. Only plain fetches of the app's own files are allowed. */
function watch(page: Page) {
  const sent: string[] = [];
  page.context().on("request", (request: Request) => {
    const url = new URL(request.url());
    if (!/^https?:$/.test(url.protocol)) return;
    if (url.hostname !== "localhost" || request.method() !== "GET" || request.postData() || request.url().includes(MARK))
      sent.push(`${request.method()} ${request.url()}`);
  });
  return sent;
}

async function add(page: Page, files: { name: string; mimeType: string; buffer: Buffer }) {
  const choosing = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Choose files" }).click();
  await (await choosing).setFiles(files);
}

test("what is typed stays on the device", async ({ page }) => {
  await open(page, "/tools/json-formatter");
  const sent = watch(page);
  await mainInput(page).fill(`{"name":"${MARK}"}`);
  await expect(output(page)).toContainText(MARK);
  await page.waitForLoadState("networkidle");
  expect(sent).toEqual([]);
});

test("a chosen picture stays on the device", async ({ page }) => {
  await open(page, "/tools/image-converter");
  const sent = watch(page);
  await add(page, { name: `${MARK}.png`, mimeType: "image/png", buffer: (await makeImage(page, "image/png"))! });
  await page.getByRole("button", { name: /^(Run|Convert)/ }).click();
  await expect(page.getByRole("button", { name: /^Download/ }).first()).toBeVisible();
  await page.waitForLoadState("networkidle");
  expect(sent).toEqual([]);
});

test("a chosen PDF and its page pictures stay on the device", async ({ page }) => {
  const document = await PDFDocument.create();
  document.addPage().drawText(MARK);
  await open(page, "/tools/pdf-organizer");
  const sent = watch(page);
  await add(page, { name: `${MARK}.pdf`, mimeType: "application/pdf", buffer: Buffer.from(await document.save()) });
  await expect(page.getByRole("img", { name: "Page 1", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Organize PDF pages" }).click();
  await expect(page.getByRole("button", { name: "Download", exact: true })).toBeVisible();
  await page.waitForLoadState("networkidle");
  expect(sent).toEqual([]);
});
