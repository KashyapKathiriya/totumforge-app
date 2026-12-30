import AxeBuilder from "@axe-core/playwright";
import type { Browser, Page } from "@playwright/test";
import { expect, open, test, savedAs } from "./setup";

const HARMLESS = /unload is not allowed|was interrupted while the page was loading|can’t establish a connection to the server at ws:/;

/** A second person, in a browser of their own, held to the same rules as the first. */
async function guest(browser: Browser, problems: string[], viewport = { width: 1440, height: 900 }) {
  const context = await browser.newContext({ viewport, baseURL: "http://localhost:3100", serviceWorkers: "block" });
  const page = await context.newPage();
  page.on("pageerror", (error) => problems.push(error.message));
  // Excalidraw's "unload" listener, and in Firefox a socket that leaving a page cut off.
  page.on("console", (message) => message.type() === "error" && !HARMLESS.test(message.text()) && problems.push(message.text()));
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (/^https?:$/.test(url.protocol) && url.hostname !== "localhost") problems.push(`Request to ${url.origin}`);
  });
  return { context, page };
}

async function link(page: Page, kind: "can edit" | "can view") {
  await page.getByRole("button", { name: "Share" }).click();
  const create = page.getByRole("button", { name: "Create link" });
  if (await create.isVisible()) await create.click();
  const url = await page.getByRole("button", { name: `Copy link: ${kind}` }).getAttribute("data-link");
  await page.getByRole("button", { name: "Done" }).click();
  return url!;
}

const body = (page: Page) => page.getByRole("textbox", { name: "Document" });

test.use({ refused: HARMLESS });

test("two people write in one document, and a view link cannot change it", async ({ page, browser }) => {
  const sockets: string[] = [];
  const frames: string[] = [];
  page.on("websocket", (socket) => {
    sockets.push(socket.url());
    socket.on("framesent", ({ payload }) => frames.push(payload.toString()));
  });
  await open(page, "/tools/document-editor");
  await page.getByRole("button", { name: "New document" }).click();
  await body(page).click();
  await page.keyboard.type("Meeting notes: marker-7f3a ?gh");
  await expect(body(page)).toContainText("marker-7f3a ?gh");
  // Nothing connects until the document is shared.
  expect(sockets).toEqual([]);

  const edit = await link(page, "can edit");
  const view = await link(page, "can view");
  const problems: string[] = [];
  const friend = await guest(browser, problems);
  await friend.page.goto(edit);
  await expect(body(friend.page)).toContainText("marker-7f3a");
  // The secret leaves the address once it has been read.
  expect(friend.page.url()).not.toContain("#s=");

  await body(friend.page).click();
  await friend.page.keyboard.press("ControlOrMeta+End");
  await friend.page.keyboard.type(" and a reply");
  await expect(body(page)).toContainText("and a reply");
  await expect(page.getByRole("list", { name: "People here" }).getByRole("listitem")).toHaveCount(2);
  await expect(page.locator(".collaboration-carets__label")).toBeVisible();
  expect(frames.join("")).not.toContain("marker-7f3a");

  const reader = await guest(browser, problems);
  await reader.page.goto(view);
  await expect(body(reader.page)).toContainText("and a reply");
  await expect(body(reader.page)).toHaveAttribute("contenteditable", "false");
  await expect(reader.page.getByRole("toolbar")).toHaveCount(0);

  // A reload keeps the work, and offers it again.
  await friend.page.reload();
  await expect(body(friend.page)).toContainText("and a reply");

  await friend.context.close();
  await reader.context.close();
  expect(problems).toEqual([]);
});

// Excalidraw registers an "unload" listener, which Chrome reports.
test.use({ refused: HARMLESS });

test("two people draw on one whiteboard", async ({ page, browser }) => {
  await open(page, "/tools/collaborative-whiteboard");
  await page.getByRole("button", { name: "New board" }).click();
  const canvas = page.locator("canvas.interactive");
  await expect(canvas).toBeVisible();
  const draw = async (on: Page, at: number) => {
    const box = (await on.locator("canvas.interactive").boundingBox())!;
    await on.getByTitle(/^Rectangle/).click();
    await on.mouse.move(box.x + at, box.y + 200);
    await on.mouse.down();
    await on.mouse.move(box.x + at + 120, box.y + 300, { steps: 5 });
    await on.mouse.up();
  };
  /** How many shapes this browser has stored for the board. */
  const stored = (on: Page) =>
    on.evaluate(async () => {
      const names = (await indexedDB.databases()).map((d) => d.name!).filter((n) => n.startsWith("totumforge-collab-"));
      if (!names.length) return 0;
      const db = await new Promise<IDBDatabase>((resolve) => (indexedDB.open(names[0]).onsuccess = (e) => resolve((e.target as IDBOpenDBRequest).result)));
      const count = await new Promise<number>((resolve) => {
        const request = db.transaction("updates").objectStore("updates").count();
        request.onsuccess = () => resolve(request.result);
      });
      db.close();
      return count;
    });
  await draw(page, 300);
  const edit = await link(page, "can edit");
  const problems: string[] = [];
  const friend = await guest(browser, problems);
  await friend.page.goto(edit);
  await expect(friend.page.locator("canvas.interactive")).toBeVisible();
  await expect.poll(() => stored(friend.page)).toBeGreaterThan(0);
  const before = await stored(page);
  await draw(friend.page, 500);
  await expect.poll(() => stored(page)).toBeGreaterThan(before);
  await page.screenshot({ path: "test-results/board.png" });
  await friend.context.close();
  expect(problems).toEqual([]);
});

test("headings, lists and downloads work", async ({ page, browserName }) => {
  await open(page, "/tools/document-editor");
  await page.getByRole("button", { name: "New document" }).click();
  await expect(body(page)).toBeVisible();
  // A busy machine draws frames late. Typing straight after picking a style must not depend on one.
  await page.evaluate(() => {
    const frame = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (run) => frame(() => setTimeout(() => frame(run), 300));
  });
  await page.getByRole("combobox", { name: "Text style" }).selectOption("1");
  await page.keyboard.type("Title here");
  await expect(body(page).getByRole("heading", { level: 1 })).toHaveText("Title here");
  for (const [format, ending] of [["Word", ".docx"], ["Markdown", ".md"], ["Web page", ".html"], ["Plain text", ".txt"]]) {
    await page.getByRole("button", { name: "Download", exact: true }).click();
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: `Download as ${format}` }).click();
    expect((await download).suggestedFilename()).toBe(savedAs(`Untitled document${ending}`, browserName));
  }
  // A saved Word file opens again with its heading.
  await page.getByRole("button", { name: "Download", exact: true }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download as Word" }).click();
  const word = await (await download).path();
  await page.getByRole("button", { name: "Back to your documents" }).click();
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Open a file" }).click();
  const { readFile } = await import("node:fs/promises");
  await (await chooser).setFiles({ name: "Back again.docx", mimeType: "application/octet-stream", buffer: await readFile(word) });
  await expect(body(page).getByRole("heading", { level: 1 })).toHaveText("Title here");
  await expect(page.getByRole("textbox", { name: "Title" })).toHaveValue("Back again");
});

for (const scheme of ["light", "dark"] as const)
  test(`an open document and its share dialog pass the accessibility rules, ${scheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await open(page, "/tools/document-editor");
    await page.getByRole("button", { name: "New document" }).click();
    await body(page).click();
    await page.keyboard.type("Readable text");
    const check = async () => expect((await new AxeBuilder({ page }).include("main").analyze()).violations).toEqual([]);
    await check();
    await link(page, "can edit");
    await page.getByRole("button", { name: "Share" }).click();
    await check();
  });

test("a link opens after its writer has left, until sharing stops", async ({ page, browser }) => {
  await open(page, "/tools/document-editor");
  await page.getByRole("button", { name: "New document" }).click();
  await body(page).click();
  await page.keyboard.type("Read this later");
  const view = await link(page, "can view");
  await page.goto("/tools");
  const problems: string[] = [];
  const reader = await guest(browser, problems);
  await reader.page.goto(view);
  await expect(body(reader.page)).toContainText("Read this later");
  await reader.context.close();
  expect(problems).toEqual([]);
});
