import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, open, test } from "./setup";

const audit = async (page: Page) =>
  (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations.map(
    ({ id, nodes }) => `${id}: ${nodes.map((node) => node.target.join(" ")).join(" | ")}`,
  );

const names = (page: Page) => page.locator(".ws-rows .ws-name > span");
const fileName = (page: Page) => page.getByRole("textbox", { name: "File name" });
const act = async (page: Page, file: string, action: string) => {
  await page.getByRole("button", { name: `More actions for ${file}` }).click();
  await page.getByRole("group", { name: `More actions for ${file}` }).getByRole("button", { name: action }).click();
};

test("a new file is named, listed, found, trashed and brought back", async ({ page }) => {
  await open(page, "/edit/flowchart#f=new");
  await expect(page).toHaveURL(/#f=[\w-]{8,}/);
  const first = page.url();
  await fileName(page).fill("Signup flow");
  await expect(page.getByRole("status").filter({ hasText: "Saved on this device" })).toBeVisible();

  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("group", { name: "File" }).getByRole("button", { name: "New" }).click();
  await expect(page).not.toHaveURL(first);
  await expect(fileName(page)).toHaveValue("Untitled flowchart");

  await open(page, "/files");
  await expect(names(page)).toHaveText(["Untitled flowchart", "Signup flow"]);
  await page.getByRole("searchbox", { name: "Search inside files" }).fill("signup");
  await expect(names(page)).toHaveText(["Signup flow"]);

  await act(page, "Signup flow", "Move to trash");
  await page.getByRole("searchbox", { name: "Search inside files" }).fill("");
  await expect(names(page)).toHaveText(["Untitled flowchart"]);
  await page.getByRole("button", { name: /^Trash/ }).click();
  await act(page, "Signup flow", "Restore");
  await page.getByRole("button", { name: /^All files/ }).click();
  await expect(names(page)).toHaveCount(2);
});

test("a spreadsheet keeps its name and is found by what is in its cells", async ({ page }) => {
  await open(page, "/edit/sheet#f=new");
  await expect(page).toHaveURL(/#f=[\w-]{8,}/);
  await fileName(page).fill("Q1 budget");
  const grid = (await page.locator(".ss-grid canvas").first().boundingBox())!;
  await page.mouse.click(grid.x + 80, grid.y + 40);
  await page.keyboard.type("timber");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("status").filter({ hasText: "Saved on this device" })).toBeVisible();
  // The grid is looked at once a second.
  await page.waitForTimeout(2000);
  await page.reload();
  await expect(fileName(page)).toHaveValue("Q1 budget");

  await open(page, "/files");
  await page.getByRole("searchbox", { name: "Search inside files" }).fill("timber");
  await expect(names(page)).toHaveText(["Q1 budget"]);
});

test("what a screen saved before becomes a file, once", async ({ page }) => {
  await open(page, "/about");
  await page.evaluate(() => localStorage.setItem("totumforge.markdown", JSON.stringify("# Old notes about walnut")));
  await open(page, "/files");
  await expect(names(page)).toHaveText(["My markdown file"]);
  await act(page, "My markdown file", "Move to trash");
  await expect(names(page)).toHaveCount(0);
  await open(page, "/files");
  await expect(page.getByText("Nothing here yet")).toBeVisible();
});

test("the launcher leads to each app's files", async ({ page }) => {
  await open(page, "/");
  // One way in at each width.
  await expect(page.getByRole("button", { name: "Apps" })).toBeHidden();
  await page.getByRole("button", { name: "Workspace", exact: true }).click();
  const list = page.getByRole("group", { name: "Workspace" });
  await expect(list.getByRole("link")).toHaveCount(15);
  // Every app shows at once on a short laptop screen.
  await page.setViewportSize({ width: 1366, height: 768 });
  expect(await list.evaluate((menu) => menu.scrollHeight <= menu.clientHeight)).toBe(true);
  await list.getByRole("link", { name: /^Sheets/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Sheets" })).toBeVisible();

  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, "/");
  await expect(page.getByRole("button", { name: "Workspace", exact: true })).toBeHidden();
  await page.getByRole("button", { name: "Apps" }).click();
  await page.getByRole("group", { name: "Apps" }).getByRole("link", { name: /^Docs/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Docs" })).toBeVisible();
});

for (const width of [1440, 360]) {
  test(`home, files and an editor are accessible at ${width}px`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width, height: 800 });
    for (const path of ["/edit/kanban#f=new", "/", "/files"]) {
      await open(page, path);
      await expect(page.getByRole("main").locator(path.startsWith("/edit") ? ".kanban, .view" : "h1").first()).toBeVisible();
      for (const theme of ["light", "dark"]) {
        await page.evaluate((t) => document.documentElement.setAttribute("data-theme", t), theme);
        expect(await audit(page), `${path} ${theme}`).toEqual([]);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), path).toBe(0);
    }
  });
}

test("a document can be searched and its words replaced, with a font and size of its own", async ({ page }) => {
  await open(page, "/edit/document#new");
  const text = page.getByRole("textbox", { name: "Document" });
  await text.click();
  await page.keyboard.type("Walnut table and walnut chair");
  await page.keyboard.press("ControlOrMeta+h");
  const find = page.getByRole("search", { name: "Find and replace" });
  await find.getByRole("textbox", { name: "Find" }).fill("walnut");
  await expect(find.getByRole("status")).toHaveText("1 of 2");
  await expect(text.locator(".doc-match")).toHaveCount(2);
  await find.getByRole("textbox", { name: "Replace with" }).fill("Oak");
  await find.getByRole("button", { name: "Replace all" }).click();
  await expect(text).toHaveText("Oak table and Oak chair");
  await find.getByRole("button", { name: "Close find" }).click();

  await text.click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.getByRole("combobox", { name: "Font", exact: true }).selectOption("Georgia");
  await page.getByRole("combobox", { name: "Font size" }).selectOption("18pt");
  await expect(text.locator("span").first()).toHaveAttribute("style", /font-family: Georgia; font-size: 18pt/);
});

test("opening a file from the device makes a new file and leaves the open one alone", async ({ page }) => {
  await open(page, "/edit/sheet#f=new");
  await fileName(page).fill("Mine");
  await expect(page.locator(".ws-state")).toHaveText(/^Saved/);
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Open", exact: true }).click();
  await (await chooser).setFiles({ name: "prices.csv", mimeType: "text/csv", buffer: Buffer.from("item,cost\nglue,4") });
  await expect(fileName(page)).toHaveValue("prices");
  await open(page, "/files");
  await expect(names(page)).toHaveText(["prices", "Mine"]);
  await page.getByRole("combobox", { name: "Sort by" }).click();
  await page.getByRole("option", { name: "Name" }).click();
  await expect(names(page)).toHaveText(["Mine", "prices"]);
});

test("files are imported from the device, shown as a list or a grid, and each empty part says what to do", async ({ page }) => {
  await page.goto("/files");
  await expect(page.getByRole("heading", { name: "Nothing here yet" })).toBeVisible();

  const chosen = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Import a file" }).click();
  await (await chosen).setFiles([
    { name: "costs.csv", mimeType: "text/csv", buffer: Buffer.from("item,cost\nrail,40\n") },
    { name: "notes.md", mimeType: "text/markdown", buffer: Buffer.from("# Hello\n") },
  ]);
  await expect(page.locator(".ws-rows .ws-name > span")).toHaveText(["notes", "costs"]);

  await page.getByRole("button", { name: "Grid view" }).click();
  await page.reload();
  await expect(page.getByRole("button", { name: "Grid view" })).toHaveAttribute("aria-pressed", "true");

  await page.getByRole("button", { name: /^Trash/ }).click();
  await expect(page.getByRole("heading", { name: "The trash is empty" })).toBeVisible();
  await page.getByRole("button", { name: "Back to all files" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("All files");

  // The list scrolls inside the window, so the bar above it cannot be scrolled away.
  expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBe(0);
});

test("a sheet's rows can be sorted and filtered", async ({ page }) => {
  await open(page, "/edit/sheet#f=new");
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Open", exact: true }).click();
  await (await chooser).setFiles({ name: "stock.csv", mimeType: "text/csv", buffer: Buffer.from("item,cost\nglue,4\nwax,2\noil,9") });
  await expect(fileName(page)).toHaveValue("stock");

  const dialog = page.getByRole("dialog", { name: "Sort and filter" });
  const sort = () => page.getByRole("button", { name: "Sort and filter" }).click();
  await sort();
  await dialog.getByRole("button", { name: "Sort A to Z" }).click();
  await sort();
  await expect(dialog.locator(".ss-values label")).toHaveText(["glue", "oil", "wax"]);
  await dialog.getByRole("checkbox", { name: "oil" }).click();
  expect(await audit(page)).toEqual([]);
  await dialog.getByRole("button", { name: "Apply filter" }).click();
  await sort();
  await dialog.getByRole("button", { name: "Sort A to Z" }).click();
  await expect(dialog.getByRole("alert")).toHaveText("Show all rows before sorting.");
  await dialog.getByRole("button", { name: "Show all rows" }).click();

  await page.getByRole("button", { name: "Chart", exact: true }).click();
  const add = page.getByRole("dialog", { name: "Add a chart" });
  await expect(add.getByRole("textbox", { name: "Cells" })).toHaveValue("A1:B4");
  await add.getByRole("textbox", { name: "Title" }).fill("Costs");
  await add.getByRole("button", { name: "Add chart" }).click();
  const chart = page.getByRole("region", { name: "Charts" }).getByRole("img");
  await expect(chart).toHaveAttribute("aria-label", "Costs: cost");
  expect(await audit(page)).toEqual([]);
  await expect(page.locator(".ws-state")).toHaveText(/^Saved/);
  await page.reload();
  await expect(chart).toBeVisible();
});

test("shapes on a slide can be dragged, resized from the keyboard and removed", async ({ page }) => {
  await open(page, "/edit/deck#f=new");
  await page.getByRole("button", { name: "Add rectangle" }).click();
  const box = page.getByRole("main").getByRole("button", { name: /^Rectangle:/ });
  const before = (await box.boundingBox())!;
  await page.mouse.move(before.x + 20, before.y + 20);
  await page.mouse.down();
  await page.mouse.move(before.x + 80, before.y + 50, { steps: 5 });
  await page.mouse.up();
  await expect.poll(async () => Math.round((await box.boundingBox())!.x - before.x)).toBeGreaterThan(50);

  await box.press("Shift+ArrowRight");
  await expect.poll(async () => (await box.boundingBox())!.width).toBeGreaterThan(before.width);
  await box.press("Enter");
  await page.getByRole("textbox", { name: "Rectangle" }).fill("Kiln");
  await page.keyboard.press("Escape");
  expect(await audit(page)).toEqual([]);
  await expect(page.locator(".ws-state")).toHaveText(/^Saved/);
  await page.reload();
  await expect(box).toContainText("Kiln");
  await box.press("Delete");
  await expect(box).toHaveCount(0);
});

test("words in a document can be commented on, answered and resolved, and it is all still there later", async ({ page }) => {
  await open(page, "/edit/document#new");
  const text = page.getByRole("textbox", { name: "Document" });
  await text.click();
  await page.keyboard.type("Sand the legs");
  await page.keyboard.press("ControlOrMeta+a");
  await page.getByRole("button", { name: "Comments", exact: true }).click();
  const panel = page.getByRole("complementary", { name: "Comments" });
  await panel.getByRole("textbox", { name: "Comment on the selected words" }).fill("Which grit?");
  await panel.getByRole("button", { name: "Comment", exact: true }).click();
  await expect(panel.getByRole("button", { name: "Sand the legs" })).toBeVisible();
  await expect(text.locator(".doc-comment")).toHaveText("Sand the legs");

  // The words are still the ones commented on after more is written on either side of them.
  await text.click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.type(" again");
  await expect(text.locator(".doc-comment")).toHaveText("Sand the legs");
  await text.locator("p").click({ position: { x: 1, y: 8 } });
  await page.keyboard.type("Then ");
  await expect(text).toHaveText("Then Sand the legs again");
  await expect(text.locator(".doc-comment")).toHaveText("Sand the legs");
  await panel.getByRole("textbox", { name: /^Reply to/ }).fill("120");
  await panel.getByRole("button", { name: "Reply", exact: true }).click();
  expect(await audit(page)).toEqual([]);

  await page.reload();
  await page.getByRole("button", { name: "Comments, 1 open" }).click();
  await expect(panel.getByRole("listitem")).toContainText(["Which grit?"]);
  await expect(panel.getByRole("listitem")).toContainText(["120"]);
  await panel.getByRole("button", { name: "Resolve", exact: true }).click();
  await expect(text.locator(".doc-comment")).toHaveCount(0);
  await panel.getByRole("button", { name: "Resolved (1)" }).click();
  await expect(panel.getByRole("button", { name: "Reopen" })).toBeVisible();
});

// Glass panels are see-through. A menu that opens over the page's text must not be.
test("the top bar's menus stay readable over the page on glass", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("totumforge:prefs", JSON.stringify({ version: 4, look: "glass", accent: "ocean", radius: 4, surface: "glass" }));
  });
  await page.goto("/");
  const solid = (selector: string) =>
    page.locator(selector).filter({ visible: true }).evaluate((menu) => Number(getComputedStyle(menu).backgroundColor.match(/[\d.]+/g)![3] ?? 1));

  await page.getByRole("button", { name: "Workspace", exact: true }).click();
  expect(await solid(".ws-menu.launcher")).toBeGreaterThan(0.9);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Tools", exact: true }).click();
  expect(await solid(".tools-menu")).toBeGreaterThan(0.9);
});

test("a file chosen from the list opens, and not the one that was open before", async ({ page }) => {
  for (const name of ["First", "Second"]) {
    await open(page, "/about");
    await open(page, "/edit/flowchart#f=new");
    await expect(page).toHaveURL(/#f=[\w-]{8,}/);
    await fileName(page).fill(name);
    await expect(page.locator(".ws-state")).toHaveText(/^Saved/);
  }
  await page.getByRole("link", { name: "Back to files" }).click();
  await page.getByRole("link", { name: "First" }).first().click();
  await expect(fileName(page)).toHaveValue("First");
});
