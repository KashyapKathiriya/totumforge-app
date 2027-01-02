import { test as base, expect, type Page } from "@playwright/test";

/**
 * The text recognition engine writes its notes as errors, and the offline test cuts the network itself. On the
 * CI machine, Playwright's own Firefox driver reports a load that was cut off when a test moves on quickly.
 */
const HARMLESS = /^Estimating resolution|net::ERR_INTERNET_DISCONNECTED|NS_BINDING_ABORTED: .*chrome:\/\/juggler\//;

/** Fails a test when the page logs an error or asks another site for anything. */
export const test = base.extend<{ clean: void; refused: RegExp | null; power: boolean; mode: void }>({
  /** Errors that a test causes on purpose. */
  refused: [null, { option: true }],
  /** Most tests use every feature, so they start in power mode. Simple mode has tests of its own. */
  power: [true, { option: true }],
  mode: [
    async ({ page, power }, use) => {
      await page.addInitScript((power) => {
        // Sandboxed frames, such as a custom tool's, have no storage.
        if (window !== window.top) return;
        const saved = JSON.parse(localStorage.getItem("totumforge:prefs") ?? "null");
        if (saved && typeof saved.power === "boolean") return;
        localStorage.setItem("totumforge:prefs", JSON.stringify({ version: 4, layout: "classic", ...saved, power }));
        const applied = JSON.parse(localStorage.getItem("totumforge:applied") ?? '{"data":{},"style":{}}');
        applied.data.power = power ? "on" : "off";
        localStorage.setItem("totumforge:applied", JSON.stringify(applied));
      }, power);
      await use();
    },
    { auto: true },
  ],
  clean: [
    async ({ page, refused }, use) => {
      const problems: string[] = [];
      page.on("pageerror", (error) => problems.push(error.message));
      page.on(
        "console",
        (message) => message.type() === "error" && !HARMLESS.test(message.text()) && !refused?.test(message.text()) && problems.push(message.text()),
      );
      page.on("request", (request) => {
        const url = new URL(request.url());
        if (/^https?:$/.test(url.protocol) && url.hostname !== "localhost") problems.push(`Request to ${url.origin}`);
      });
      await use();
      expect(problems).toEqual([]);
    },
    { auto: true },
  ],
});
export { expect };

export const output = (page: Page) => page.getByRole("region", { name: /\boutput$/i });
export const mainInput = (page: Page) => page.locator("main:visible textarea").first();

/** Opens a page and waits until the saved settings are in, which means that the app is running. */
export async function open(page: Page, path: string) {
  await page.goto(path);
  // The page removes this once React runs it. See src/visual/lib/earlyInput.ts.
  await page.waitForFunction(() => !("earlyInput" in window));
  await page.waitForFunction(async () => {
    const databases = await indexedDB.databases();
    return databases.some((database) => database.name === "totumforge");
  });
}

/** Draws a picture in the page and returns its bytes. */
export async function makeImage(page: Page, type: string, draw: "photo" | "clear" | "text" = "photo") {
  const bytes = await page.evaluate(
    async ({ type, draw }) => {
      const canvas = document.createElement("canvas");
      [canvas.width, canvas.height] = draw === "text" ? [640, 160] : [120, 80];
      const context = canvas.getContext("2d")!;
      if (draw === "photo") {
        context.fillStyle = "#d33";
        context.fillRect(0, 0, 60, 80);
        context.fillStyle = "#36c";
        context.fillRect(60, 0, 60, 80);
      } else if (draw === "text") {
        context.fillStyle = "#fff";
        context.fillRect(0, 0, 640, 160);
        context.fillStyle = "#000";
        context.font = "48px serif";
        context.fillText("Measure twice", 40, 95);
      }
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type));
      return blob?.type === type ? [...new Uint8Array(await blob.arrayBuffer())] : null;
    },
    { type, draw },
  );
  return bytes && Buffer.from(bytes);
}

/** Picks from a drop-down list, the way a person does. */
export async function choose(page: Page, list: string, option: string) {
  await page.getByRole("combobox", { name: list }).click();
  await page.getByRole("option", { name: option, exact: true }).click();
}

/**
 * The file name a download suggests. Playwright's WebKit builds for Windows report a space as "_"
 * (microsoft/playwright#44130); the Linux build (1.66.1, checked in the cloud) keeps it, as Safari does.
 * Each is asserted as it is, so a change in either shows up.
 */
export const savedAs = (name: string, browserName: string) => (browserName === "webkit" && process.platform !== "linux" ? name.replace(/ /g, "_") : name);
