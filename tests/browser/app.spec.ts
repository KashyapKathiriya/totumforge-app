import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { choose, expect, mainInput, makeImage, open, output, test } from "./setup";

const CATEGORIES = [
  "File conversion",
  "Diagrams and boards",
  "Developer",
  "Text and writing",
  "Data",
  "PDF and documents",
  "Images",
  "Color and design",
  "Security",
  "Files",
  "Convert and calculate",
  "Audio and video",
  "Everyday and business",
  "AI",
];
const PAGES = [
  "/",
  "/tools",
  "/category/developer",
  "/category/images",
  "/category/convert",
  "/tools/mind-map", "/tools/flowchart", "/tools/spreadsheet", "/tools/presentation", "/tools/gantt-chart", "/tools/roadmap", "/tools/kanban-board", "/tools/org-chart", "/tools/swot-analysis", "/tools/eisenhower-matrix", "/tools/retrospective-board",
  "/tools/convert-anything",
  "/tools/png-to-jpg",
  "/tools/json-formatter",
  "/tools/pdf-merge",
  "/tools/image-converter",
  "/tools/password-generator",
  "/tools/text-diff",
  "/tools/regex-tester",
  "/tools/color-converter",
  "/tools/qr-code-generator",
  "/tools/pdf-split",
  "/custom-tools",
  "/pipelines",
  "/history",
  "/settings",
  "/guides",
  "/guides/format-and-check-json",
  "/about",
  "/privacy",
];
/** The pages in parts, so that the long sweeps over all of them share the workers. */
const PARTS = Array.from({ length: Math.ceil(PAGES.length / 10) }, (_, i) => PAGES.slice(i * 10, i * 10 + 10));

test("the home page holds only the tools and the categories", async ({ page }) => {
  await open(page, "/");
  await expect(page.getByRole("region", { name: "Browse by category" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Popular" })).toHaveCount(0);
  await expect(page.locator("main").getByRole("heading", { name: "Guides" })).toHaveCount(0);
});

test("the bench shows an example until something is typed", async ({ page }) => {
  await open(page, "/");
  await expect(output(page)).toContainText('"order": "TF-2041"');
  await expect(page.getByRole("button", { name: "Copy", exact: true })).toBeDisabled();
  await mainInput(page).fill('{"a":1}');
  await expect(output(page)).toHaveText(/^\{\s*"a": 1\s*\}$/);
  await expect(page.getByRole("button", { name: "Copy", exact: true })).toBeEnabled();
  // The tool's own page carries on with the same text.
  await page.getByRole("link", { name: "All options" }).click();
  await expect(page).toHaveURL(/json-formatter/);
  await expect(mainInput(page)).toHaveValue('{"a":1}');
});

test("the bench offers a better tool, and tabs work with the keyboard", async ({ page }) => {
  await open(page, "/");
  await page.getByRole("tab", { name: "Word counter" }).click();
  await mainInput(page).fill('{"a":1}');
  await page.getByRole("group", { name: "Matching tools" }).getByRole("button", { name: "Open in JSON formatter" }).click();
  await expect(page.getByRole("tab", { name: "JSON" })).toHaveAttribute("aria-selected", "true");
  await expect(output(page)).toContainText('"a": 1');
  await page.getByRole("tab", { name: "JSON" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("tab", { name: "Image", exact: true })).toBeFocused();
  await page.getByRole("button", { name: "Try a sample" }).click();
  await expect(page.getByRole("list", { name: "Files" }).getByRole("listitem")).toHaveCount(3, { timeout: 20_000 });
});

test("text pasted on the home page opens in the tool that fits", async ({ page, browserName }) => {
  // Firefox empties the clipboard of a paste that a script makes.
  test.skip(browserName === "firefox");
  await open(page, "/");
  await page.evaluate(() => {
    const data = new DataTransfer();
    data.setData("text/plain", "https%3A%2F%2Fexample.com%2F%3Fq%3Dbar%20clamp");
    document.body.dispatchEvent(new ClipboardEvent("paste", { bubbles: true, cancelable: true, clipboardData: data }));
  });
  await expect(page.getByRole("tab", { name: "URL" })).toHaveAttribute("aria-selected", "true");
  await expect(output(page)).toContainText("https://example.com/?q=bar clamp");
});

test("the menu shows one category's tools at a time, and closes with Escape", async ({ page }) => {
  await open(page, "/tools");
  const menu = page.locator("#tools-menu");
  await page.getByRole("button", { name: "Tools", exact: true }).click();
  await expect(menu.getByRole("navigation", { name: "Categories" }).getByRole("link")).toHaveText(CATEGORIES.map((name) => new RegExp(`^${name}`)));
  await expect(menu.getByRole("link", { name: "Convert anything" })).toBeVisible();
  await menu.getByRole("link", { name: /^Developer/ }).focus();
  await expect(menu.getByRole("link", { name: "JSON formatter" })).toBeVisible();
  await menu.getByRole("link", { name: /^PDF and documents/ }).focus();
  await expect(menu.getByRole("link", { name: "Merge PDF" })).toBeVisible();
  await expect(menu.getByRole("link", { name: "JSON formatter" })).toBeHidden();
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await page.getByRole("button", { name: "Tools", exact: true }).click();
  await menu.getByRole("link", { name: /^PDF and documents/ }).click();
  await expect(page).toHaveURL(/category\/pdf$/);
  await expect(menu).toBeHidden();
});

test("on a phone the menu opens a category in place", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, "/tools");
  await page.getByRole("button", { name: "Tools", exact: true }).click();
  const menu = page.locator("#tools-menu");
  await menu.getByRole("button", { name: /^PDF and documents/ }).click();
  await menu.getByRole("link", { name: "Merge PDF" }).click();
  await expect(page).toHaveURL(/tools\/pdf-merge$/);
});

test("a category has a page with only its own tools", async ({ page }) => {
  await open(page, "/");
  await page
    .getByRole("region", { name: "Browse by category" })
    .getByRole("link", { name: /^Security/ })
    .click();
  await expect(page).toHaveURL(/category\/security$/);
  await expect(page.locator(".catalogue .tool-name")).toHaveText([
    "Password generator",
    "Certificate decoder",
    "Encrypt text or file",
    "Hash generator",
    "HMAC generator",
    "JWT signer",
    "Key format converter",
    "Key pair generator",
    "One-time codes",
    "Passphrase generator",
    "Password hash",
    "Password strength",
    "Password vault",
    "Random secret",
    "Secret scanner",
    "Security header builder",
    "Verify checksum",
  ]);
});

test("a long category has headings, and can be filtered", async ({ page }) => {
  await open(page, "/category/developer");
  await expect(page.getByRole("navigation", { name: "Groups" }).getByRole("link")).toHaveCount(5);
  await page.getByRole("button", { name: "Generates" }).click();
  await expect(page.getByRole("navigation", { name: "Groups" })).toBeHidden();
  // In the page only: the sidebar keeps its pinned tools whatever the filter says.
  await expect(page.getByRole("main").getByRole("link", { name: /^UUID generator/ })).toBeVisible();
  await expect(page.getByRole("main").getByRole("link", { name: /^JSON formatter/ })).toBeHidden();
});

test("a tool can be pinned from a list", async ({ page }) => {
  await open(page, "/category/security");
  const pin = page.getByRole("button", { name: "Pin Hash generator" });
  await expect(pin).toHaveAttribute("aria-pressed", "false");
  await pin.click();
  await expect(pin).toHaveAttribute("aria-pressed", "true");
  await open(page, "/");
  await expect(page.getByRole("tab", { name: "Hash" })).toBeAttached();
});

test("search opens tools, runs commands and starts conversions", async ({ page }) => {
  await open(page, "/");
  await page.keyboard.press("Control+k");
  const box = page.getByRole("combobox", { name: "Search" });
  await box.fill("b64 hello");
  await expect(page.getByRole("option", { name: /aGVsbG8=/ })).toHaveAttribute("aria-selected", "true");
  await box.fill("png to jpg");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/image-converter/);
  await expect(page.getByRole("radio", { name: "JPEG" })).toBeChecked();
  await page.keyboard.press("Control+k");
  await box.fill("text clea");
  await expect(page.getByRole("listbox", { name: "Results" }).getByRole("option").first()).toContainText("Text cleaner");
  await page.keyboard.press("Escape");
  await expect(box).toBeHidden();
});

test("output can be sent to another tool", async ({ page }) => {
  await open(page, "/tools/json-formatter");
  await mainInput(page).fill('{"a":1}');
  await page.getByText("Minify", { exact: true }).click();
  await expect(output(page)).toHaveText('{"a":1}');
  await page.getByRole("button", { name: "Send to" }).click();
  await page.getByRole("combobox", { name: "Search" }).fill("base64");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/base64-converter/);
  await expect(output(page)).toContainText("eyJhIjoxfQ==");
  // The first tool keeps its work.
  await page.goBack();
  await expect(mainInput(page)).toHaveValue('{"a":1}');
});

test("the bench can be arranged and is still there after a reload", async ({ page }) => {
  await open(page, "/");
  const tabs = page.getByRole("tab");
  await expect(tabs).toHaveCount(5);
  await page.getByRole("button", { name: "Arrange", exact: true }).click();
  await page.getByRole("button", { name: "Move JSON formatter later" }).click();
  await page.getByRole("button", { name: "Remove Word counter" }).click();
  const rows = page.locator(".arrange li");
  await rows.nth(3).dragTo(rows.first());
  await expect(rows).toHaveText([/Password/, /Image converter/, /JSON/, /Merge PDF/]);
  await page.getByRole("button", { name: "Add a tab" }).click();
  await page.getByRole("option", { name: /Word counter/ }).click();
  await page.getByRole("button", { name: "Done", exact: true }).click();
  await page.reload();
  await expect(tabs).toHaveText(["Password", "Image", "JSON", "Merge PDF", "Word counter"]);
  await page.keyboard.press("Alt+1");
  await expect(page).toHaveURL(/password-generator/);
});

const layout = (page: Page) =>
  page
    .locator("[data-block]")
    .evaluateAll((blocks) =>
      blocks.map((block) => `${(block as HTMLElement).dataset.block} ${(block as HTMLElement).style.getPropertyValue("--w")}`),
    );

test("tools get their own panels, which move and resize, and stay after a reload", async ({ page }) => {
  test.slow();
  await open(page, "/");
  await page.getByRole("button", { name: "Arrange", exact: true }).click();
  await page.getByRole("button", { name: "Workbench" }).click();
  await expect.poll(() => layout(page)).toEqual(["json-formatter 7", "image-converter 5", "pdf-merge 5", "word-counter 7", "tabs 12"]);

  // Safari takes no drags while the blocks still glide.
  await page.waitForTimeout(500);
  // With the mouse: the third panel goes before the first, then gets narrower and taller.
  const grip = (await page.locator("[data-block=pdf-merge] .grip").boundingBox())!;
  const first = (await page.locator("[data-block=json-formatter]").boundingBox())!;
  await page.mouse.move(grip.x + 30, grip.y + 10);
  await page.mouse.down();
  await page.mouse.move(first.x + 60, first.y + 100, { steps: 6 });
  await page.mouse.up();
  await expect.poll(async () => (await layout(page))[0]).toBe("pdf-merge 5");
  const panel = page.locator("[data-block=pdf-merge]");
  await expect(panel.locator(".on-bench")).toHaveCSS("height", "420px");
  await page.waitForTimeout(500);
  const corner = (await panel.locator(".corner").boundingBox())!;
  await page.mouse.move(corner.x + 10, corner.y + 10);
  await page.mouse.down();
  await page.mouse.move(corner.x - 100, corner.y + 90, { steps: 6 });
  await page.mouse.up();
  await expect.poll(async () => (await layout(page))[0]).toBe("pdf-merge 4");
  await expect(panel.locator(".on-bench")).toHaveCSS("height", "500px");

  // With the keyboard.
  await page.locator("[data-block=word-counter] .grip").focus();
  await page.keyboard.press("ArrowUp");
  await expect.poll(async () => (await layout(page))[2]).toBe("word-counter 7");
  await page.keyboard.press("Shift+ArrowLeft");
  await expect.poll(async () => (await layout(page))[2]).toBe("word-counter 6");
  await expect(page.locator("[data-block=word-counter] .grip")).toBeFocused();
  // Quick presses all count.
  for (const key of ["ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown"]) await page.keyboard.press(key);
  for (let i = 0; i < 2; i++) await page.keyboard.press("Shift+ArrowLeft");
  for (let i = 0; i < 2; i++) await page.keyboard.press("Shift+ArrowRight");
  await expect.poll(async () => (await layout(page))[2]).toBe("word-counter 6");

  await page.getByRole("button", { name: "Remove Image converter from the page" }).click();
  await expect(page.getByRole("tab", { name: "Image", exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("region", { name: "Arrange the page" })).toBeHidden();
  const kept = ["pdf-merge 4", "json-formatter 7", "word-counter 6", "tabs 12"];
  await expect.poll(() => layout(page)).toEqual(kept);
  await page.reload();
  await expect.poll(() => layout(page)).toEqual(kept);

  // A panel works like the tool itself, and text that fits it goes there.
  const json = page.getByRole("region", { name: "JSON formatter", exact: true });
  await json.getByRole("textbox").fill('{"b":2}');
  await expect(json.getByRole("region", { name: "Output" })).toHaveText(/"b": 2/);

  await page.getByRole("button", { name: "Arrange", exact: true }).click();
  await page.getByRole("button", { name: "Reset layout" }).click();
  await expect(page.locator("[data-block=headline]")).toBeVisible();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect.poll(() => layout(page)).toEqual(kept);
});

test("a page without tabs sends pasted text to the right tool", async ({ page, browserName }) => {
  test.skip(browserName === "firefox");
  await open(page, "/");
  await page.getByRole("button", { name: "Arrange", exact: true }).click();
  await page.getByRole("button", { name: "Only tools" }).click();
  await page.getByRole("button", { name: "Done", exact: true }).click();
  await expect(page.locator("[data-block]")).toHaveCount(5);
  await page.evaluate(() => {
    const data = new DataTransfer();
    data.setData("text/plain", "[1,2]");
    document.body.dispatchEvent(new ClipboardEvent("paste", { bubbles: true, cancelable: true, clipboardData: data }));
  });
  const panel = page.getByRole("region", { name: "JSON formatter", exact: true });
  await expect(panel.getByRole("textbox")).toHaveValue("[1,2]");
  await expect(panel).toBeInViewport();
});

test("a phone shows one column and can be arranged by touch buttons", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, "/");
  // The example's result makes the panel taller, which moves the buttons below it.
  await expect(output(page)).toContainText("TF-2041");
  await page.getByRole("button", { name: "Arrange", exact: true }).click();
  await page.getByRole("button", { name: "Workbench" }).click();
  await page.getByRole("button", { name: "Move Image converter earlier" }).click();
  await expect.poll(async () => (await layout(page))[0]).toBe("image-converter 5");
  await page.getByRole("button", { name: "Done", exact: true }).click();
  const widths = await page.locator("[data-block]").evaluateAll((blocks) => [...new Set(blocks.map((block) => block.clientWidth))]);
  // A desktop browser's scrollbar takes some of the width, and a phone's does not.
  const room = await page.evaluate(() => document.documentElement.clientWidth);
  expect(widths).toEqual([room - 32]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(room);
});

test("settings change the look, keep it, and can undo a reset", async ({ page }) => {
  await open(page, "/settings");
  const root = page.locator("html");
  await page.getByRole("button", { name: "Terminal" }).click();
  await expect(root).toHaveAttribute("data-theme", "dark");
  await expect(root).toHaveAttribute("data-options", "left");
  await page.getByRole("radio", { name: "Rose" }).check({ force: true });
  await page.reload({ waitUntil: "commit" });
  // Set by the script in the page head, before the app starts.
  await expect(root).toHaveAttribute("data-density", "compact");
  await expect(root).toHaveCSS("--accent", /be123c/);
  await page.getByRole("button", { name: "Reset settings" }).click();
  await expect(root).toHaveAttribute("data-theme", "system");
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(root).toHaveAttribute("data-theme", "dark");
});

test("erasing asks first, then removes what was saved", async ({ page }) => {
  await open(page, "/settings");
  await page.getByRole("button", { name: "Terminal" }).click();
  await page.getByRole("button", { name: "Erase everything" }).click();
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.getByRole("button", { name: "Erase everything" }).click();
  await page.getByRole("button", { name: "Erase", exact: true }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator("html")).toHaveAttribute("data-theme", "system");
});

test("guides, about and privacy can be read, and the footer leads to them", async ({ page }) => {
  await open(page, "/");
  await page.getByRole("contentinfo").getByRole("link", { name: "Guides" }).click();
  // The home page shows the same guide, so wait until it has been left.
  await expect(page.getByRole("heading", { level: 1, name: "Guides" })).toBeVisible();
  await page.getByRole("link", { name: /^Format and check JSON/ }).click();
  await page.getByRole("link", { name: "Open tool" }).click();
  await expect(page).toHaveURL(/tools\/json-formatter$/);
  for (const name of ["About", "Privacy"]) {
    await page.getByRole("contentinfo").getByRole("link", { name }).click();
    await expect(page.getByRole("link", { name: "mesnalysis2011@gmail.com" })).toBeVisible();
  }
});

test("history lists what was run, by day", async ({ page }) => {
  await open(page, "/tools/json-formatter");
  await mainInput(page).fill('{"a":1}');
  await expect(output(page)).toContainText('"a": 1');
  await page.waitForTimeout(2500);
  await open(page, "/history");
  await expect(page.getByRole("region", { name: "Today" }).getByRole("button", { name: /^Reopen JSON formatter/ })).toBeVisible();
});

test("shortcuts can be changed", async ({ page }) => {
  await open(page, "/tools");
  await page.keyboard.press("?");
  await page.getByRole("button", { name: /Change shortcut for Go home/ }).click();
  await page.keyboard.press("Control+k");
  await expect(page.getByText(/already used by/)).toBeVisible();
  await page.keyboard.press("Alt+h");
  await expect(page.getByRole("button", { name: /Go home, now Alt H/ })).toBeVisible();
  await page.keyboard.press("Escape");
  await page.keyboard.press("Alt+h");
  await expect(page).toHaveURL(/\/$/);
  await page.locator("h1:visible").click();
  await page.keyboard.press("g");
  await page.keyboard.press("t");
  await expect(page).toHaveURL(/\/tools$/);
});

test("a link carries the settings, and a tool page explains itself", async ({ page }) => {
  await open(page, "/tools/password-generator#length=40");
  await expect(page.getByRole("spinbutton", { name: "Length" })).toHaveValue("40");
  await expect(page.getByRole("heading", { name: "How to use it" })).toBeVisible();
  await page.getByText("Is my data uploaded?").click();
  await expect(page.getByText(/^No\. The work happens/)).toBeVisible();
  await expect(page.getByRole("region", { name: "Related tools" }).getByRole("listitem")).toHaveCount(5);
});

test("on a phone the options fold into one line", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, "/tools/json-formatter");
  await expect(page.getByRole("radio", { name: "Minify" })).toBeHidden();
  await page.getByRole("button", { name: /^Options/ }).click();
  await expect(page.getByText("Minify", { exact: true })).toBeVisible();
});

test("presets are saved with a tool", async ({ page }) => {
  await open(page, "/tools/password-generator");
  await page.getByRole("spinbutton", { name: "Length" }).fill("40");
  await page.getByRole("button", { name: "Save as preset" }).click();
  await page.getByRole("textbox", { name: /preset name/i }).fill("Long");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("combobox", { name: "Preset" })).toHaveText("Long");
  // Saving finishes just after the page shows the preset.
  await page.waitForTimeout(500);
  await page.reload();
  await choose(page, "Preset", "Long");
  await expect(page.getByRole("spinbutton", { name: "Length" })).toHaveValue("40");
});

test("files can be dropped and pasted anywhere", async ({ page, browserName }) => {
  await open(page, "/tools");
  const bytes = [...(await makeImage(page, "image/png"))!];
  const send = (kind: "drop" | "paste") =>
    page.evaluate(
      ({ bytes, kind }) => {
        const data = new DataTransfer();
        data.items.add(new File([new Uint8Array(bytes)], "photo.png", { type: "image/png" }));
        if (kind === "drop") {
          document.body.dispatchEvent(new DragEvent("dragenter", { bubbles: true, dataTransfer: data }));
          document.body.dispatchEvent(new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer: data }));
        } else document.body.dispatchEvent(new ClipboardEvent("paste", { bubbles: true, cancelable: true, clipboardData: data }));
      },
      { bytes, kind },
    );
  await send("drop");
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("tab", { name: "Image", exact: true })).toHaveAttribute("aria-selected", "true");
  const files = page.getByRole("list", { name: "Files" }).getByRole("listitem");
  await expect(files).toHaveCount(1);
  // Firefox empties the clipboard of a paste that a script makes, so only the others can check it.
  if (browserName !== "firefox") {
    await send("paste");
    await expect(files).toHaveCount(2);
  }
  await expect(page.locator(".drop-overlay")).toBeHidden();
});

test("the page of all tools finds tools", async ({ page }) => {
  await open(page, "/tools");
  const rows = page.locator(".tool-list li");
  const headings = page.locator(".tool-group h2");
  await expect(headings).toHaveText(CATEGORIES);
  await expect(rows).toHaveCount(CATEGORIES.length * 6 - 2);
  await page.getByRole("searchbox").fill("roman");
  await expect(rows).toHaveCount(1);
  await page.getByRole("searchbox").fill("zzzzzz");
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(headings).toHaveText(CATEGORIES);
});

test("text typed before the app has started is kept", async ({ page }) => {
  await page.goto("/tools", { waitUntil: "commit" });
  await page.getByRole("searchbox").fill("roman");
  await expect(page.locator(".tool-list li")).toHaveCount(1);
  await expect(page.getByRole("searchbox")).toHaveValue("roman");
});

test("an unknown address says so", async ({ page }) => {
  const response = await page.request.get("/tools/nothing-here");
  expect(await response.text()).toContain("There is no page here");
});

const AXE = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"];
test.describe("accessibility rules pass", () => {
  for (const surface of ["solid", "glass"] as const) {
    /** Every rule in the light theme. Then the same page turns dark, where only the rules about color can differ. */
    const sweep = async (page: Page) => {
      await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
      if (surface === "glass")
        await page.addInitScript(() => {
          const saved = JSON.parse(localStorage.getItem("totumforge:prefs") ?? "{}");
          if (!saved.look) localStorage.setItem("totumforge:prefs", JSON.stringify({ ...saved, version: 4, look: "glass", accent: "ocean", radius: 4, surface: "glass" }));
        });
      const problems: string[] = [];
      const note = (where: string, { violations }: Awaited<ReturnType<AxeBuilder["analyze"]>>) => {
        for (const { id, nodes } of violations) problems.push(`${where}: ${id}: ${nodes.map((node) => node.target.join(" ")).join(" | ")}`);
      };
      const check = async (where: string) => {
        note(where, await new AxeBuilder({ page }).withTags(AXE).analyze());
        await page.emulateMedia({ colorScheme: "dark" });
        // Canvases and editors are drawn again for the other theme.
        await page.waitForTimeout(100);
        note(`${where}, dark`, await new AxeBuilder({ page }).withRules(["color-contrast", "link-in-text-block"]).analyze());
        await page.emulateMedia({ colorScheme: "light" });
      };
      return { check, problems };
    };
    for (const [i, pages] of PARTS.entries())
      test(`${surface}, pages part ${i + 1}`, async ({ page }) => {
        test.slow();
        const { check, problems } = await sweep(page);
        for (const path of pages) {
          await open(page, path);
          const sample = page.getByRole("button", { name: "Try a sample" });
          // A pipeline with no steps has nothing to fill in yet.
          if ((await sample.count()) && (await sample.isEnabled())) await sample.click();
          await page.waitForTimeout(400);
          await check(path);
        }
        expect(problems).toEqual([]);
      });
    test(`${surface}, search, shortcuts and arranging`, async ({ page }) => {
      test.slow();
      const { check, problems } = await sweep(page);
      await open(page, "/privacy");
      await page.keyboard.press("Control+k");
      await check("search");
      await page.keyboard.press("Escape");
      await page.keyboard.press("?");
      await check("shortcuts");
      await open(page, "/");
      await page.getByRole("button", { name: "Arrange", exact: true }).click();
      await check("arranging the default page");
      await page.getByRole("button", { name: "Workbench" }).click();
      await check("arranging panels");
      await page.getByRole("button", { name: "Done", exact: true }).click();
      await check("panels");
      expect(problems).toEqual([]);
    });
  }
});

for (const width of [360, 768, 1280])
  for (const [i, pages] of PARTS.entries())
  test(`nothing is cut off at ${width} px, pages part ${i + 1}`, async ({ page }) => {
    test.slow();
    await page.setViewportSize({ width, height: 800 });
    const problems: string[] = [];
    for (const path of pages) {
      await open(page, path);
      const sample = page.getByRole("button", { name: "Try a sample" });
      // A pipeline with no steps has nothing to fill in yet.
      if ((await sample.count()) && (await sample.isEnabled())) await sample.click();
      await page.waitForTimeout(300);
      problems.push(
        ...(await page.evaluate((path) => {
          const wide = document.documentElement.scrollWidth > innerWidth ? [`${path}: page scrolls sideways`] : [];
          const lost = [...document.querySelectorAll("button, input, select, a")]
            .filter(
              (element) => element.checkVisibility({ visibilityProperty: true }) && !element.closest(".tabs, .category-nav, .catalogue .chips, .clip, .output, .editor, .ic-toolbar-container, .sl-list, .kb-board"),
            )
            .filter((element) => {
              const box = element.getBoundingClientRect();
              return box.width > 0 && (box.right > innerWidth + 1 || box.left < -1);
            })
            .map((element) => `${path}: ${element.outerHTML.slice(0, 80)}`);
          return [...wide, ...lost];
        }, path)),
      );
    }
    expect(problems).toEqual([]);
  });

test.describe("the page that is not found", () => {
  // The browser reports the missing page itself, which is expected here.
  test.use({ refused: /status of 404/ });
  for (const colorScheme of ["light", "dark"] as const)
    test(`passes the accessibility rules and fits a phone, ${colorScheme}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
      await page.setViewportSize({ width: 360, height: 800 });
      await open(page, "/no-such-page");
      await expect(page.getByRole("heading", { name: "There is no page here" })).toBeVisible();
      const { violations } = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"])
        .analyze();
      expect(violations.map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.target.join(" ")).join(" | ")}`)).toEqual([]);
      // Nothing runs off to the side, whether or not the scrollbar takes room.
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
    });
});

test.describe("offline", () => {
  test.use({ serviceWorkers: "allow" });
  test("a visited tool still opens without a network", async ({ page, context, browserName }) => {
    test.skip(browserName !== "chromium");
    await open(page, "/");
    await page.evaluate(() => navigator.serviceWorker.ready);
    await open(page, "/tools/json-formatter");
    await page.waitForTimeout(1500);
    await context.setOffline(true);
    await page.reload();
    await mainInput(page).fill('{"a":1}');
    await expect(output(page)).toContainText('"a": 1');
  });

  test("a PDF tool that was only opened still runs without a network", async ({ page, context, browserName }) => {
    test.skip(browserName !== "chromium");
    await open(page, "/");
    await page.evaluate(() => navigator.serviceWorker.ready);
    await open(page, "/tools/pdf-merge");
    await page.waitForTimeout(3000);
    await context.setOffline(true);
    await page.reload();
    await page.getByRole("button", { name: "Try a sample" }).click();
    await expect(page.locator(".tool-panel img").first()).toBeVisible();
    await page.getByRole("button", { name: "Merge PDF", exact: true }).click();
    await expect(
      page
        .getByRole("link", { name: /Download/ })
        .or(page.getByRole("button", { name: /Download/ }))
        .first(),
    ).toBeVisible();
  });
});

test.describe("custom tools", () => {
  // The browser reports what the sandbox refuses, which is what this test is after.
  test.use({ refused: /^(Refused to (connect to|load) |\[JavaScript Error: "Content-Security-Policy).*(icon\.svg|sw\.js)/ });

  test("a custom tool runs only on Run, and its code cannot reach the app or the network", async ({ page }) => {
    await open(page, "/custom-tools");
    const code = page.getByRole("textbox", { name: "JavaScript" });
    const output = page.getByRole("region", { name: "Output text" });
    const runButton = page.getByRole("button", { name: "Run", exact: true });

    await page.getByRole("textbox", { name: "Text", exact: true }).fill("oak");
    await runButton.click();
    await expect(output).toHaveText("OAK");

    await code.fill(`async function run() {
      const tried = async (what) => { try { await what(); return "reached"; } catch { return "blocked"; } };
      return {
        page: typeof document,
        storage: typeof localStorage,
        database: await tried(() => new Promise((done, fail) => { const open = indexedDB.open("totumforge"); open.onsuccess = done; open.onerror = fail; })),
        fetch: await tried(() => fetch("${new URL("/icon.svg", page.url())}")),
        script: await tried(() => importScripts("${new URL("/sw.js", page.url())}")),
      };
    }`);
    await runButton.click();
    await expect(output).toContainText('"fetch"');
    expect(JSON.parse(await output.innerText())).toEqual({
      page: "undefined",
      storage: "undefined",
      database: "blocked",
      fetch: "blocked",
      script: "blocked",
    });

    // A loop that never ends leaves the page usable, and Stop ends it.
    await code.fill("function run() { for (;;) {} }");
    await runButton.click();
    await page.getByRole("button", { name: "Stop" }).click();
    await expect(page.locator("iframe")).toHaveCount(0);

    // Saved code is not run again by opening it.
    await code.fill('function run() { return "again"; }');
    await page.getByRole("textbox", { name: "Tool name" }).fill("Mine");
    await page.getByRole("button", { name: "Save" }).click();
    await page.reload();
    await page.getByRole("button", { name: "Mine", exact: true }).click();
    await expect(code).toHaveValue('function run() { return "again"; }');
    await expect(page.getByRole("status").filter({ hasText: "Not run" })).toBeVisible();
    await expect(page.locator("iframe")).toHaveCount(0);
  });
});

// The sidebar once left the list of tools in the narrow column meant for the category rail.
test("lists of tools keep their width beside the sidebar, wide and narrow", async ({ page }) => {
  for (const width of [1920, 1100]) {
    await page.setViewportSize({ width, height: 900 });
    for (const path of ["/tools", "/category/developer"]) {
      await open(page, path);
      for (let turn = 0; turn < 2; turn++) {
        const main = (await page.locator("#main").boundingBox())!;
        const list = (await page.locator(".catalogue-main").boundingBox())!;
        expect(list.width, `${path} at ${width}`).toBeGreaterThan(Math.min(main.width - 100, 1100));
        await page.getByRole("button", { name: "Collapse" }).click();
      }
    }
  }
});

// Phones once showed a calculator's answer first, with its fields folded away under "Options".
test("a calculator's fields are open on a phone, and come before the answer", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await open(page, "/tools/loan-calculator");
  const field = page.getByLabel("Amount");
  await expect(field).toBeVisible();
  expect((await field.boundingBox())!.y).toBeLessThan((await page.getByRole("region", { name: "Output" }).boundingBox())!.y);
});

test("a very long group shows its first tools and the rest on request, but a search sees them all", async ({ page }) => {
  await open(page, "/category/convert");
  const main = page.getByRole("main");
  const more = main.getByRole("button", { name: /^Show all \d+/ }).first();
  await expect(more).toBeVisible();
  const before = await main.getByRole("link", { name: /\bto\b/ }).count();
  await more.click();
  expect(await main.getByRole("link", { name: /\bto\b/ }).count()).toBeGreaterThan(before);
  await open(page, "/category/convert");
  await main.getByRole("searchbox", { name: "Filter tools" }).fill("webp");
  await expect(main.getByRole("button", { name: /^Show all/ })).toHaveCount(0);
});
