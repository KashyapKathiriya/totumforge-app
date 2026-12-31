import { readFileSync } from "node:fs";
import { expect, open, test } from "./setup";

test("an encrypted backup brings files back after everything is erased", async ({ page }) => {
  await page.goto("/edit/coderunner#f=new");
  await page.getByRole("textbox", { name: "Code of main.ts" }).fill("const kept = 1;");
  await expect(page.getByText("Saved on this device")).toBeVisible();

  await open(page, "/tools/document-editor");
  await page.getByRole("button", { name: "New document" }).click();
  await page.getByRole("textbox", { name: "Document" }).click();
  await page.keyboard.type("marker-7f3a");
  await expect(page.getByRole("textbox", { name: "Document" })).toContainText("marker-7f3a");

  await open(page, "/settings");
  await page.getByRole("button", { name: "Export everything" }).click();
  await page.getByLabel("Passphrase, if you want it encrypted").fill("correct horse");
  await page.getByLabel("The same passphrase again").fill("correct horse");
  const saving = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download backup" }).click();
  const file = readFileSync(await (await saving).path());
  expect(file.subarray(0, 5).toString()).toBe("TFBK1");

  await page.getByRole("button", { name: "Erase everything" }).click();
  await page.getByRole("dialog", { name: "Erase everything" }).getByRole("button", { name: "Erase", exact: true }).click();
  await page.waitForURL(/\/$/);

  await open(page, "/settings");
  const choosing = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Import from a file" }).click();
  await (await choosing).setFiles({ name: "all.totum", mimeType: "application/octet-stream", buffer: file });
  await page.getByLabel("Passphrase", { exact: true }).fill("wrong horse");
  await page.getByRole("button", { name: "Open", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Encrypted backup" }).getByRole("alert")).toContainText("passphrase");
  await page.getByLabel("Passphrase", { exact: true }).fill("correct horse");
  await page.getByRole("button", { name: "Open", exact: true }).click();
  // The page reloads once everything is written.
  const reloaded = page.waitForEvent("load");
  await page.getByRole("button", { name: "Restore" }).click();
  await reloaded;

  await page.goto("/files");
  await expect(page.getByRole("link", { name: "Untitled document" })).toBeVisible();
  await page.getByRole("link", { name: "Untitled document" }).click();
  await expect(page.getByRole("textbox", { name: "Document" })).toContainText("marker-7f3a");

  await page.goto("/files");
  await page.getByRole("link", { name: "Untitled code project" }).click();
  await expect(page.getByRole("textbox", { name: "Code of main.ts" })).toContainText("const kept = 1;");
});
