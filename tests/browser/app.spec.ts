import AxeBuilder from "@axe-core/playwright";
import { expect, mainInput, makeImage, open, output, test } from "./setup";

const PAGES = [
  "/",
  "/tools",
  "/category/developer",
  "/category/images",
  "/tools/json-formatter",
  "/tools/pdf-merge",
  "/tools/image-converter",
  "/tools/password-generator",
];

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

test("the menu lists the tools and closes with Escape", async ({ page }) => {
  await open(page, "/tools");
  const menu = page.locator("#tools-menu");
  await page.getByRole("button", { name: "Tools", exact: true }).click();
  await expect(menu.getByRole("link")).toHaveCount(11);
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await page.getByRole("button", { name: "Tools", exact: true }).click();
  await menu.getByRole("link", { name: /Merge PDF/ }).click();
  await expect(page).toHaveURL(/pdf-merge/);
  await expect(menu).toBeHidden();
});

test("a band shows a real result for each tool", async ({ page }) => {
  await open(page, "/");
  const band = page.locator("#words");
  await band.scrollIntoViewIfNeeded();
  for (const name of ["Password generator", "Text cleaner", "Word counter"]) {
    await band
      .getByRole("button", { name: new RegExp(`^${name} `) })
      .first()
      .click();
    await expect(band.locator(".window").first()).toBeVisible();
    await expect(band.getByRole("link", { name: `Use ${name}` })).toBeVisible();
  }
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
  await box.fill("clea");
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
  await expect(tabs).toHaveCount(10);
  await page.getByRole("button", { name: "Arrange" }).click();
  await page.getByRole("button", { name: "Move JSON formatter later" }).click();
  await page.getByRole("button", { name: "Remove Image to text" }).click();
  await page.getByRole("button", { name: "Remove Word counter" }).click();
  const rows = page.locator(".arrange li");
  await rows.nth(2).dragTo(rows.first());
  await expect(rows).toHaveText([/Merge PDF/, /Image converter/, /JSON/, /Password/, /URL/, /Base64/, /UUID/, /Text cleaner/]);
  await page.getByRole("button", { name: "Add tool" }).click();
  await page.getByRole("option", { name: /Word counter/ }).click();
  await page.getByRole("button", { name: "Done" }).click();
  await page.reload();
  await expect(tabs).toHaveText(["Merge PDF", "Image", "JSON", "Password", "URL", "Base64", "UUID", "Text cleaner", "Word counter"]);
  await page.keyboard.press("Alt+4");
  await expect(page).toHaveURL(/password-generator/);
});

test("customize changes the look, keeps it, and can undo a reset", async ({ page }) => {
  await open(page, "/tools/json-formatter");
  const root = page.locator("html");
  await page.getByRole("button", { name: "Customize" }).click();
  await page.getByRole("button", { name: "Terminal" }).click();
  await expect(root).toHaveAttribute("data-theme", "dark");
  await expect(root).toHaveAttribute("data-options", "left");
  await page.getByRole("radio", { name: "Rose" }).check({ force: true });
  await page.reload({ waitUntil: "commit" });
  // Set by the script in the page head, before the app starts.
  await expect(root).toHaveAttribute("data-density", "compact");
  await expect(root).toHaveCSS("--accent", /be123c/);
  await page.getByRole("button", { name: "Customize" }).click();
  await page.getByRole("button", { name: "Reset everything" }).click();
  await expect(root).toHaveAttribute("data-theme", "system");
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(root).toHaveAttribute("data-theme", "dark");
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

test("presets are saved with a tool", async ({ page }) => {
  await open(page, "/tools/password-generator");
  await page.getByRole("spinbutton", { name: "Length" }).fill("40");
  await page.getByRole("button", { name: "Save as preset" }).click();
  await page.getByRole("textbox", { name: /preset name/i }).fill("Long");
  await page.keyboard.press("Enter");
  await page.reload();
  await page.getByRole("combobox", { name: "Preset" }).selectOption("Long");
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

test("the list of tools can be filtered", async ({ page }) => {
  await open(page, "/tools");
  await page.getByRole("searchbox").fill("password");
  await expect(page.locator(".tool-list a")).toHaveCount(1);
  await page.getByRole("searchbox").fill("zzzzzz");
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(page.locator(".tool-list a")).toHaveCount(10);
});

test("text typed before the app has started is kept", async ({ page }) => {
  await page.goto("/tools", { waitUntil: "commit" });
  await page.getByRole("searchbox").fill("password");
  await expect(page.locator(".tool-list a")).toHaveCount(1);
  await expect(page.getByRole("searchbox")).toHaveValue("password");
});

test("an unknown address says so", async ({ page }) => {
  const response = await page.request.get("/tools/nothing-here");
  expect(await response.text()).toContain("There is no page here");
});

for (const colorScheme of ["light", "dark"] as const)
  test(`accessibility rules pass, ${colorScheme}`, async ({ page }) => {
    test.slow();
    await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
    const problems: string[] = [];
    const check = async (where: string) => {
      const { violations } = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"])
        .analyze();
      for (const { id, nodes } of violations) problems.push(`${where}: ${id}: ${nodes.map((node) => node.target.join(" ")).join(" | ")}`);
    };
    for (const path of PAGES) {
      await open(page, path);
      const sample = page.getByRole("button", { name: "Try a sample" });
      if (await sample.count()) await sample.click();
      await page.waitForTimeout(400);
      await check(path);
    }
    await page.getByRole("button", { name: "Customize" }).click();
    await check("customize");
    await page.keyboard.press("Control+k");
    await check("search");
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Keyboard shortcuts" }).click();
    await check("shortcuts");
    expect(problems).toEqual([]);
  });

for (const width of [360, 768, 1280])
  test(`nothing is cut off at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    const problems: string[] = [];
    for (const path of PAGES) {
      await open(page, path);
      const sample = page.getByRole("button", { name: "Try a sample" });
      if (await sample.count()) await sample.click();
      await page.waitForTimeout(300);
      problems.push(
        ...(await page.evaluate((path) => {
          const wide = document.documentElement.scrollWidth > innerWidth ? [`${path}: page scrolls sideways`] : [];
          const lost = [...document.querySelectorAll("button, input, select, a")]
            .filter((element) => element.checkVisibility({ visibilityProperty: true }) && !element.closest(".tabs, .clip, .output, .editor"))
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
