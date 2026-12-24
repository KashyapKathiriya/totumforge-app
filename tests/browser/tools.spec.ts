import { readFile } from "node:fs/promises";
import { PDFDocument } from "@cantoo/pdf-lib";
import { DECLARATIONS } from "../../src/engine/registry.generated";
import { expect, mainInput, makeImage, open, output, test } from "./setup";

for (const tool of DECLARATIONS.filter((tool) => tool.inputs[0]?.kind === "text")) {
  test(`${tool.name}: sample, download and clear`, async ({ page }) => {
    await open(page, `/tools/${tool.slug}`);
    await expect(page).toHaveTitle(new RegExp(tool.name));
    await expect(page.getByText("Nothing to work on yet")).toBeVisible();
    await page.getByRole("button", { name: "Try a sample" }).click();
    await expect(output(page)).not.toBeEmpty();
    await expect(page.getByRole("button", { name: "Copy", exact: true })).toBeEnabled();
    const waiting = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download", exact: true }).click();
    const file = await waiting;
    expect((await readFile(await file.path())).length).toBeGreaterThan(5);
    expect(file.suggestedFilename()).toMatch(new RegExp(`^${tool.slug}\\.(txt|json)$`));
  });
}

for (const slug of ["uuid-generator", "password-generator"]) {
  test(`${slug}: makes a new value each time`, async ({ page }) => {
    await open(page, `/tools/${slug}`);
    await expect(output(page)).not.toBeEmpty();
    const first = await output(page).innerText();
    await page.getByRole("button", { name: "Generate again" }).click();
    await expect(output(page)).not.toHaveText(first);
  });
}

test("JSON formatter: options, views and a mistake", async ({ page }) => {
  await open(page, "/tools/json-formatter");
  await mainInput(page).fill('[{"b":1,"a":2},{"b":3,"a":4}]');
  await expect(output(page)).toContainText('"b": 1');
  await page.getByText("Minify", { exact: true }).click();
  await expect(output(page)).toHaveText('[{"b":1,"a":2},{"b":3,"a":4}]');
  await page.getByRole("button", { name: "Table" }).click();
  await expect(output(page).getByRole("columnheader")).toHaveText(["b", "a"]);

  await mainInput(page).fill('{\n  "a": 1,\n  "b": 2,\n}');
  const alert = page.locator(".tool-error");
  await expect(alert).toContainText("line");
  await alert.getByRole("button").first().click();
  await expect(mainInput(page)).toBeFocused();
  await expect(page.getByText("Showing the last good result")).toBeVisible();
});

test("Base64 converter: a file goes in and comes back out", async ({ page }) => {
  await open(page, "/tools/base64-converter");
  const original = (await makeImage(page, "image/png"))!;
  const choosing = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: /open a file/i }).click();
  await (await choosing).setFiles({ name: "photo.png", mimeType: "image/png", buffer: original });
  await expect(output(page)).toContainText(original.toString("base64").slice(0, 40));

  await page.goto("/tools/base64-converter");
  await mainInput(page).fill(original.toString("base64"));
  await page.getByText("Decode", { exact: true }).click();
  await expect(output(page)).toContainText("This decodes to a file");
  const waiting = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download", exact: true }).click();
  expect(await readFile(await (await waiting).path())).toEqual(original);
});

test("Merge PDF: order, page ranges and result", async ({ page }) => {
  await open(page, "/tools/pdf-merge");
  await page.getByRole("button", { name: "Try a sample" }).click();
  const rows = page.getByRole("list", { name: "Files in order" }).getByRole("listitem");
  await expect(rows).toHaveCount(3);
  await page.getByRole("button", { name: "Move finish-notes.pdf up" }).click();
  await expect(rows.nth(1)).toContainText("finish-notes.pdf");
  await page.getByRole("button", { name: "Remove finish-notes.pdf" }).click();
  await expect(rows).toHaveCount(2);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(rows).toHaveCount(3);

  await page.getByLabel("Pages for bench-plan.pdf").fill("99");
  await page.getByRole("button", { name: "Merge PDF", exact: true }).click();
  await expect(rows.first().locator(".tool-error")).toBeVisible();
  await page.getByLabel("Pages for bench-plan.pdf").fill("1");
  await page.getByRole("button", { name: "Merge PDF", exact: true }).click();
  const waiting = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download", exact: true }).click();
  const file = await waiting;
  expect(file.suggestedFilename()).toBe("merged.pdf");
  expect((await PDFDocument.load(await readFile(await file.path()))).getPageCount()).toBeGreaterThanOrEqual(3);
});

test("Image converter: every format that this browser can write", async ({ page, browserName }) => {
  await open(page, "/tools/image-converter");
  const files = [];
  for (const type of ["image/png", "image/jpeg", "image/webp"]) {
    const buffer = await makeImage(page, type);
    if (buffer) files.push({ name: `red-blue.${type.slice(6)}`, mimeType: type, buffer });
  }
  files.push({ name: "broken.png", mimeType: "image/png", buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]) });
  const choosing = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: /choose files/i }).click();
  await (await choosing).setFiles(files);

  const good = files.length - 1;
  const starts: Record<string, number[]> = { WebP: [0x52, 0x49, 0x46, 0x46], JPEG: [0xff, 0xd8, 0xff], PNG: [0x89, 0x50, 0x4e, 0x47] };
  for (const [format, start] of Object.entries(starts)) {
    await page.locator(".segmented").getByText(format, { exact: true }).click();
    await page.getByRole("button", { name: /^Run/ }).click();
    await expect(page.locator(".status")).toContainText(`${good} of ${files.length} done, 1 failed`);
    if (format === "WebP" && browserName === "firefox") {
      // Playwright's Firefox never reports a WebP download, so read the result from the preview instead.
      const head = await page.getByRole("img", { name: /^Converted/ }).evaluate(async (image: HTMLImageElement) => {
        const blob = await (await fetch(image.src)).blob();
        return [...new Uint8Array(await blob.slice(0, 4).arrayBuffer())];
      });
      expect(head).toEqual(start);
      continue;
    }
    const downloads: Promise<number[]>[] = [];
    page.removeAllListeners("download");
    page.on("download", (file) => downloads.push(file.path().then(async (path) => [...(await readFile(path)).subarray(0, start.length)])));
    await page.getByRole("button", { name: /^Download/ }).click();
    await expect.poll(() => downloads.length).toBe(good);
    for (const head of await Promise.all(downloads)) expect(head).toEqual(start);
  }
});

test("Image converter: JPEG fills transparent areas", async ({ page }) => {
  await open(page, "/tools/image-converter");
  const clear = (await makeImage(page, "image/png", "clear"))!;
  const choosing = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: /choose files/i }).click();
  await (await choosing).setFiles({ name: "clear.png", mimeType: "image/png", buffer: clear });
  await page.locator(".segmented").getByText("JPEG", { exact: true }).click();
  await page
    .getByLabel(/fill transparent/i)
    .first()
    .fill("#00ff00");
  await page.getByRole("button", { name: "Run", exact: true }).click();
  const after = page.getByRole("img", { name: "Converted clear.jpg" });
  await expect(after).toBeVisible();
  const pixel = await after.evaluate((image: HTMLImageElement) => {
    const context = document.createElement("canvas").getContext("2d")!;
    context.drawImage(image, 0, 0);
    return [...context.getImageData(5, 5, 1, 1).data];
  });
  expect(pixel[0]).toBeLessThan(12);
  expect(pixel[1]).toBeGreaterThan(243);
});

test("Image to text: asks once, then reads the picture", async ({ page }) => {
  test.slow();
  await open(page, "/tools/ocr-extract");
  const picture = (await makeImage(page, "image/png", "text"))!;
  const vendor: string[] = [];
  page.on("request", (request) => request.url().includes("/vendor/") && vendor.push(request.url()));
  const choosing = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: /choose files/i }).click();
  await (await choosing).setFiles({ name: "sign.png", mimeType: "image/png", buffer: picture });
  await page.getByRole("button", { name: "Run", exact: true }).click();
  await expect(page.getByText("This tool needs one download")).toBeVisible();
  expect(vendor).toEqual([]);
  await page.getByRole("button", { name: "Download and continue" }).click();
  await expect(page.getByRole("region", { name: "Result for sign.png" })).toContainText("Measure twice", { timeout: 60_000 });
});
