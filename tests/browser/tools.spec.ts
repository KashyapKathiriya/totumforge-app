import { readFile } from "node:fs/promises";
import { PDFDocument, rgb } from "@cantoo/pdf-lib";
import { DECLARATIONS } from "../../src/engine/registry.generated";
import type { Page } from "@playwright/test";
import { choose, expect, mainInput, makeImage, open, output, test } from "./setup";

const MAKES_FILE = [
  "barcode-generator",
  "calendar-file",
  "code-image",
  "color-blindness",
  "contact-card",
  "encrypt-file",
  "function-plotter",
  "invoice-maker",
  "markdown-to-word",
  "markdown-to-pdf",
  "placeholder-image",
  "receipt-maker",
  "resume-builder",
  "social-image",
];

for (const tool of DECLARATIONS.filter((tool) => tool.inputs[0]?.kind === "text" && tool.slug !== "qr-code-generator")) {
  test(`${tool.name}: sample, download and clear`, async ({ page }) => {
    await open(page, `/tools/${tool.slug}`);
    await expect(page).toHaveTitle(new RegExp(tool.name));
    await expect(page.getByText("Nothing to work on yet")).toBeVisible();
    await page.getByRole("button", { name: "Try a sample" }).click();
    // Some tools answer with a picture or a file, which can be downloaded but not copied.
    const asFile = MAKES_FILE.includes(tool.slug);
    if (asFile) await expect(output(page).locator("img, .empty-state, h2, p").first()).toBeVisible();
    else {
      await expect(output(page)).not.toBeEmpty();
      await expect(page.getByRole("button", { name: "Copy", exact: true })).toBeEnabled();
    }
    const waiting = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download", exact: true }).click();
    const file = await waiting;
    expect((await readFile(await file.path())).length).toBeGreaterThan(5);
    if (!asFile) expect(file.suggestedFilename()).toMatch(new RegExp(`^${tool.slug}\\.(txt|json|patch)$`));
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
  await expect(output(page).getByRole("img")).toBeVisible();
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
      const head = await page.getByRole("img", { name: /^New / }).evaluate(async (image: HTMLImageElement) => {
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
  const after = page.getByRole("img", { name: "New clear.jpg" });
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

async function addFiles(page: Page, ...files: { name: string; mimeType: string; buffer: Buffer }[]) {
  const choosing = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: /choose files/i }).click();
  await (await choosing).setFiles(files);
}
async function downloaded(page: Page, name: string | RegExp = "Download"): Promise<{ name: string; bytes: Buffer }> {
  const waiting = page.waitForEvent("download");
  await page.getByRole("button", { name, exact: typeof name === "string" }).click();
  const file = await waiting;
  return { name: file.suggestedFilename(), bytes: await readFile(await file.path()) };
}
/** Size and some colors of the picture on the page. */
const look = (page: Page, name: RegExp, ...points: [number, number][]) =>
  page.getByRole("img", { name }).evaluate(async (image: HTMLImageElement, points) => {
    await image.decode();
    const canvas = document.createElement("canvas");
    [canvas.width, canvas.height] = [image.naturalWidth, image.naturalHeight];
    const context = canvas.getContext("2d")!;
    context.drawImage(image, 0, 0);
    return { size: [canvas.width, canvas.height], colors: points.map(([x, y]) => [...context.getImageData(x, y, 1, 1).data.subarray(0, 3)]) };
  }, points);

test("Text diff: split, unified and the patch", async ({ page }) => {
  await open(page, "/tools/text-diff");
  await page.getByRole("textbox", { name: "Original" }).fill("port: 3000\nend\n");
  await page.getByRole("textbox", { name: "Changed" }).fill("port: 4000\nend\n");
  await expect(output(page).locator("tr").first()).toHaveText(/port: 3000.*port: 4000/);
  await expect(output(page).locator("mark")).toHaveText(["3000", "4000"]);
  await page.getByText("Unified", { exact: true }).click();
  await expect(output(page).locator("tr")).toHaveCount(3);
  expect((await downloaded(page)).bytes.toString()).toContain("-port: 3000\n+port: 4000");
});

test("Regex tester: marks matches, and a pattern that never ends is stopped", async ({ page, browserName }) => {
  await open(page, "/tools/regex-tester");
  await page.getByRole("textbox", { name: /^Text/ }).fill("ash 12 oak 345");
  await expect(page.getByRole("status").filter({ hasText: "Type a pattern" })).toBeVisible();
  await page.getByRole("textbox", { name: "Pattern" }).fill("\\d+");
  await expect(output(page).locator("mark")).toHaveText(["12", "345"]);
  await page.getByRole("textbox", { name: /^Text/ }).fill(`${"a".repeat(40)}!`);
  await page.getByRole("textbox", { name: "Pattern" }).fill("(a+)+$");
  // WebKit gives up by itself and calls it no match.
  if (browserName === "webkit") await expect(page.getByRole("status").filter({ hasText: "may have stopped early" })).toBeVisible();
  else await expect(page.locator(".tool-error")).toContainText("took too long", { timeout: 10_000 });
  await page.getByRole("textbox", { name: "Pattern" }).fill("!");
  await expect(output(page).locator("mark")).toHaveText(["!"]);
});

test("Hash generator: a text file keeps its exact bytes", async ({ page }) => {
  await open(page, "/tools/hash-generator");
  const choosing = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: /open a file/i }).click();
  await (await choosing).setFiles({ name: "note.txt", mimeType: "text/plain", buffer: Buffer.from([0xef, 0xbb, 0xbf, 0x61]) });
  await expect(output(page)).toContainText("3fbb7c3a");
  await page.getByRole("textbox", { name: "Compare with" }).fill("3FBB7C3A");
  await expect(page.getByRole("status").filter({ hasText: "Matches CRC32" })).toBeVisible();
});

test("Color converter: typing and the picker", async ({ page }) => {
  await open(page, "/tools/color-converter");
  await page.getByRole("textbox", { name: "Color", exact: true }).fill("teal");
  await expect(output(page)).toContainText("rgb(0 128 128)");
  await expect(page.getByLabel("Pick a color")).toHaveValue("#008080");
  await page.getByLabel("Pick a color").fill("#ff0000");
  await expect(output(page)).toContainText("hsl(0 100% 50%)");
});

test("Timestamp converter: any time zone", async ({ page }) => {
  await open(page, "/tools/timestamp-converter");
  await mainInput(page).fill("1798134600");
  await page.getByRole("combobox", { name: "Time zone" }).fill("kolk");
  await page.getByRole("option", { name: "Asia/Kolkata" }).click();
  await expect(output(page)).toContainText("2026-12-24T23:20:00+05:30");
});

test("QR code generator: a link, Wi-Fi and a picture in the middle", async ({ page }) => {
  await open(page, "/tools/qr-code-generator");
  const passed = page.getByRole("status").filter({ hasText: "Test scan passed" });
  await mainInput(page).fill("https://example.com/");
  await expect(passed).toBeVisible();
  await expect(output(page).getByRole("img")).toBeVisible();
  const svg = await downloaded(page);
  expect(svg.name).toBe("qr-code.svg");
  expect(svg.bytes.toString()).toMatch(/^<svg /);

  const logo = (await makeImage(page, "image/png"))!;
  const choosing = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Choose a picture" }).click();
  await (await choosing).setFiles({ name: "logo.png", mimeType: "image/png", buffer: logo });
  await expect(page.getByRole("button", { name: "logo.png" })).toBeVisible();
  await expect(passed).toBeVisible();
  await page.getByText("PNG", { exact: true }).click();
  await expect(page.getByRole("img", { name: "qr-code.png" })).toBeVisible();
  const { size, colors } = await look(page, /qr-code/, [490, 512], [530, 512], [10, 10]);
  expect(size).toEqual([1024, 1024]);
  // The picture is red on its left half and blue on its right.
  expect(colors[0][0]).toBeGreaterThan(180);
  expect(colors[1][2]).toBeGreaterThan(180);
  expect(colors[2]).toEqual([255, 255, 255]);

  await page.getByText("Wi-Fi", { exact: true }).click();
  await expect(page.getByText("Nothing to work on yet")).toBeVisible();
  await page.getByRole("button", { name: "Try a sample" }).click();
  await expect(page.getByRole("textbox", { name: "Network name" })).toHaveValue("Workshop");
  await expect(passed).toBeVisible();
});

test("Resize image: longest side, crop and edges", async ({ page }) => {
  await open(page, "/tools/image-resizer");
  await addFiles(page, { name: "red-blue.png", mimeType: "image/png", buffer: (await makeImage(page, "image/png"))! });
  await page.getByRole("spinbutton", { name: "Longest side" }).fill("60");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("img", { name: "New red-blue-60x40.png" })).toBeVisible();
  expect((await look(page, /^New/, [5, 5], [55, 5])).colors).toEqual([
    [221, 51, 51],
    [51, 102, 204],
  ]);
  await choose(page, "Resize by", "Width and height");
  await page.getByRole("spinbutton", { name: "Width" }).fill("40");
  await page.getByRole("spinbutton", { name: "Height" }).fill("40");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("img", { name: "New red-blue-40x40.png" })).toBeVisible();
  await choose(page, "When the shape differs", "Fit and add edges");
  await expect.poll(async () => (await look(page, /^New/, [20, 2])).colors[0]).toEqual([255, 255, 255]);
});

test("Remove image metadata: the sample loses its location", async ({ page }) => {
  await open(page, "/tools/image-metadata-remover");
  await page.getByRole("button", { name: "Try a sample" }).click();
  await expect(page.getByRole("list", { name: "Files" }).getByRole("listitem")).toHaveCount(3, { timeout: 20_000 });
  await page.getByRole("button", { name: /^Run all/ }).click();
  await expect(page.getByText("Removed: location, camera details").first()).toBeVisible();
  await page.getByRole("button", { name: "Remove shelf.jpg" }).click();
  await page.getByRole("button", { name: "Remove planes.jpg" }).click();
  const { name, bytes } = await downloaded(page);
  expect(name).toBe("workbench-clean.jpg");
  expect(bytes.includes("Exif")).toBe(false);
  expect(bytes.includes("sample camera")).toBe(false);
  expect((await look(page, /^New/)).size).toEqual([1800, 1200]);
});

async function makePdf(pages: number) {
  const pdf = await PDFDocument.create();
  for (let i = 0; i < pages; i++) pdf.addPage([200, 100]).drawRectangle({ x: 0, y: 0, width: 100, height: 100, color: rgb(1, 0, 0) });
  return Buffer.from(await pdf.save());
}

test("Split PDF: a ZIP, single parts and ranges", async ({ page }) => {
  await open(page, "/tools/pdf-split");
  await addFiles(page, { name: "plan.pdf", mimeType: "application/pdf", buffer: await makePdf(3) });
  const parts = page.getByRole("list", { name: "Results" }).getByRole("listitem");
  await expect(parts).toHaveCount(3);
  const one = await downloaded(page, "Download plan 2, page 2.pdf");
  expect((await PDFDocument.load(one.bytes)).getPageCount()).toBe(1);
  await choose(page, "Split by", "Page ranges");
  await page.getByRole("textbox", { name: "Ranges" }).fill("1, 2-3");
  await expect(parts).toHaveCount(2);
  await page.getByRole("button", { name: "Run", exact: true }).click();
  const zip = await downloaded(page);
  // WebKit on some Linux systems writes a space in a download's name as "_".
  expect(zip.name).toMatch(/^plan[ _]split\.zip$/);
  expect(zip.bytes.subarray(0, 2).toString()).toBe("PK");
});

test("PDF to images: draws the pages", async ({ page }) => {
  await open(page, "/tools/pdf-to-images");
  await page.getByRole("button", { name: "Try a sample" }).click();
  await expect(page.getByText("Choose the options, then press Run.")).toBeVisible();
  await page.getByRole("button", { name: "Run", exact: true }).click();
  await expect(page.getByRole("list", { name: "Results" }).getByRole("listitem")).toHaveCount(3, { timeout: 20_000 });

  await open(page, "/tools/pdf-to-images");
  await addFiles(page, { name: "red.pdf", mimeType: "application/pdf", buffer: await makePdf(1) });
  await choose(page, "Sharpness", "Small, 72 DPI");
  await page.getByRole("button", { name: "Run", exact: true }).click();
  await expect(page.locator(".status")).toContainText("1 of 1 done");
  const { name, bytes } = await downloaded(page);
  expect(name).toMatch(/^red[ _]1\.png$/);
  const pixels = await page.evaluate(
    async (data) => {
      const image = await createImageBitmap(new Blob([new Uint8Array(data)], { type: "image/png" }));
      const canvas = document.createElement("canvas");
      [canvas.width, canvas.height] = [image.width, image.height];
      const context = canvas.getContext("2d")!;
      context.drawImage(image, 0, 0);
      return [[image.width, image.height], [...context.getImageData(50, 50, 1, 1).data], [...context.getImageData(150, 50, 1, 1).data]];
    },
    [...bytes],
  );
  expect(pixels).toEqual([
    [200, 100],
    [255, 0, 0, 255],
    [255, 255, 255, 255],
  ]);
});

test("Markdown to PDF: writes the rupee sign and Greek with a font the app serves", async ({ page }) => {
  await open(page, "/tools/markdown-to-pdf");
  await mainInput(page).fill("# Total ₹1,250\n\nPaid **₹500** in Ω, `₹5` left.\n\n| Item | Price |\n| --- | --- |\n| Chai | ₹20 |");
  await expect(output(page).getByRole("img", { name: /First page/ })).toBeVisible();
  const { bytes } = await downloaded(page);
  expect(bytes.toString("latin1")).toContain("DejaVuSans");
});
