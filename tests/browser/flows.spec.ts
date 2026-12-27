import { readFile } from "node:fs/promises";
import { expect, open, test } from "./setup";

test("a file tool says how large a file may be before one is chosen", async ({ page }) => {
  await open(page, "/tools/create-zip");
  await expect(page.getByText("Up to 5,000 files and 500 MB together.", { exact: true })).toBeVisible();
  await page.getByText("How large can my files be?").click();
  await expect(page.getByText(/Very large files also depend/)).toBeVisible();
});

test("a slow run can be stopped and started again", async ({ page }) => {
  await open(page, "/tools/password-hash");
  await page
    .getByRole("button", { name: "bcrypt", exact: true })
    .or(page.getByRole("radio", { name: "bcrypt", exact: true }))
    .click();
  await page
    .getByRole("spinbutton", { name: "bcrypt cost" })
    .or(page.getByRole("slider", { name: "bcrypt cost" }))
    .first()
    .fill("15");
  await page.keyboard.press("Enter");
  await page.getByRole("textbox", { name: "Password" }).fill("plane");
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(page.getByText("Stopped. Change the input or run again.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Run again" })).toBeVisible();
});

test("pipelines: start from a template, undo, export and import", async ({ page }) => {
  await open(page, "/pipelines");
  const steps = page.getByRole("list", { name: "Steps" }).locator("> li");
  await page.getByRole("button", { name: /^Tidy a list/ }).click();
  await expect(steps).toHaveCount(2);
  await page.getByRole("button", { name: "Run", exact: true }).click();
  await expect(page.getByRole("region", { name: "Output text" })).toContainText("ash");

  await page.getByRole("button", { name: /^Remove step 2/ }).click();
  await expect(steps).toHaveCount(1);
  await page.getByRole("button", { name: "Undo" }).last().click();
  await expect(steps).toHaveCount(2);

  const saving = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export" }).click();
  const file = await saving;
  expect(file.suggestedFilename()).toMatch(/^Tidy[ _]a[ _]list\.pipeline\.json$/);
  const path = await file.path();
  await page.getByRole("button", { name: "New pipeline" }).click();
  await expect(steps).toHaveCount(0);
  const choosing = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Import" }).click();
  await (await choosing).setFiles({ name: "tidy.pipeline.json", mimeType: "application/json", buffer: await readFile(path) });
  await expect(steps).toHaveCount(2);
});

test("a task shows its tools, and a tool links its guide", async ({ page }) => {
  await open(page, "/tools");
  await page.getByRole("button", { name: "Debug an API" }).click();
  const group = page.getByRole("region", { name: "Debug an API" });
  await expect(group.getByRole("link", { name: /^JWT decoder/ })).toBeVisible();
  await expect(page.getByRole("region", { name: "PDF" })).toHaveCount(0);
  await page.getByRole("button", { name: "Debug an API" }).click();
  await expect(page.getByRole("region", { name: "PDF" })).toHaveCount(1);

  await open(page, "/tools/json-formatter");
  await page.getByRole("link", { name: "Format and check JSON" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Format and check JSON" })).toBeVisible();
});

test("pipelines: says when a step will not get what it reads, before running", async ({ page }) => {
  await open(page, "/pipelines");
  await page.getByRole("button", { name: /^JSON to a spreadsheet/ }).click();
  await expect(page.getByText(/This step reads/)).toHaveCount(0);
  await page.getByRole("button", { name: /^Move step 1, .* down/ }).click();
  await expect(page.getByText("This step reads JSON, but step 1 makes CSV.")).toBeVisible();
  await expect(page.getByRole("status").filter({ hasText: "Check step 2 before running" })).toBeVisible();
});

test("a very long text is edited in parts, and the tool still works on all of it", async ({ page }) => {
  await open(page, "/tools/line-tools");
  const lines = 30_000;
  const choosing = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Open a text file" }).click();
  await (
    await choosing
  ).setFiles({
    name: "list.txt",
    mimeType: "text/plain",
    buffer: Buffer.from(Array.from({ length: lines }, (_, i) => `item ${i}`).join("\n")),
  });
  await expect(page.getByRole("group", { name: "Parts of the text" })).toContainText("Lines 1 to 2,000 of 30,000");
  await expect(page.getByText("30,000 lines · ")).toBeVisible();
  await page.getByRole("button", { name: "Clear", exact: true }).click();
  await expect(page.getByRole("textbox", { name: /^Input/ })).toBeEditable();
});

test("focus stays in place when the control that had it goes away", async ({ page }) => {
  await open(page, "/tools/image-compressor");
  const press = async (name: string | RegExp) => {
    await page.getByRole("button", { name }).first().focus();
    await page.keyboard.press("Enter");
  };
  await press("Try a sample");
  await expect(page.locator(".file-list .file-row").first()).toBeFocused();
  await press(/^Remove .*\.png/);
  await expect(page.locator(".file-list .file-row").first()).toBeFocused();
  await press("Clear");
  await expect(page.getByRole("button", { name: "Choose files" })).toBeFocused();

  await open(page, "/pipelines");
  await press(/^Tidy a list/);
  await press(/^Move step 1.*down/);
  await expect(page.getByRole("button", { name: /^Move step 2.*up/ })).toBeFocused();
});

test("text boxes under several fields keep room to type in", async ({ page }) => {
  await open(page, "/tools/invoice-maker");
  await page.getByRole("button", { name: "Try a sample" }).first().click();
  for (const name of [/^Bill to/, /^Items/, /^Notes/]) {
    const box = await page.getByRole("textbox", { name }).boundingBox();
    expect(box!.height).toBeGreaterThan(60);
  }
});

test.describe("an editor with a preview", () => {
  // WebKit reports that the test tool's own script was kept out of the preview, which runs none.
  test.use({ refused: /Blocked script execution in 'about:srcdoc'/ });
  test("long text in an editor can be edited part by part", async ({ page }) => {
    await open(page, "/tools/markdown-editor");
    const lines = Array.from({ length: 12_000 }, (_, i) => `line ${i + 1}`).join("\n");
    const choosing = page.waitForEvent("filechooser");
    await page.getByRole("button", { name: "Open file" }).click();
    await (await choosing).setFiles({ name: "long.md", mimeType: "text/markdown", buffer: Buffer.from(lines) });
    const box = page.getByRole("textbox", { name: "Markdown" });
    const parts = page.getByRole("group", { name: "Parts of the text" });
    await expect(parts).toContainText("Lines 1 to 2,000 of 12,000");
    await parts.getByRole("button", { name: "Next part" }).click();
    await expect(box).toHaveValue(/^line 2001\n/);
    await box.press("Control+Home");
    await box.pressSequentially("new ");
    await expect(box).toHaveValue(/^new line 2001\n/);

    const saving = page.waitForEvent("download");
    await page.getByRole("button", { name: "Save .md" }).click();
    const saved = (await readFile(await (await saving).path(), "utf8")).split("\n");
    expect(saved).toHaveLength(12_000);
    expect(saved.slice(1999, 2002)).toEqual(["line 2000", "new line 2001", "line 2002"]);
  });
});
