import { readFile } from "node:fs/promises";
import { expect, open, test } from "./setup";

test("Spreadsheet: calculates, keeps the work, and opens and saves files", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await open(page, "/tools/spreadsheet");
  const name = page.getByRole("textbox", { name: "Workbook name" });
  await expect(name).toHaveValue("Budget");

  const download = async (format: string) => {
    await page.getByRole("combobox", { name: "Save as" }).click();
    await page.getByRole("option", { name: format }).click();
    const waiting = page.waitForEvent("download");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    const file = await waiting;
    return { name: file.suggestedFilename(), bytes: await readFile(await file.path()) };
  };
  expect((await download("CSV, this sheet")).bytes.toString()).toContain("Total,1750,1738.5,11.5");

  // A formula typed into the grid is worked out and still there after a reload.
  // A slow machine can lose keys typed while the grid is still drawing, so it types until the cell holds the answer.
  await expect(async () => {
    await page.locator(".ss-grid canvas").first().click({ position: { x: 90, y: 180 } });
    await page.keyboard.type("=6*7");
    await page.keyboard.press("Enter");
    expect((await download("CSV, this sheet")).bytes.toString()).toContain("42");
  }).toPass({ timeout: 20_000 });
  // Leaving saves at once. Asking for that here, rather than waiting for the timer, leaves time to write it.
  await page.evaluate(() => window.dispatchEvent(new Event("pagehide")));
  await page.waitForTimeout(1500);
  await page.reload();
  await expect(name).toHaveValue("Budget");
  expect((await download("CSV, this sheet")).bytes.toString()).toContain("42");

  const excel = await download("Excel (.xlsx)");
  expect(excel.name).toBe("Budget.xlsx");

  const pick = async (file: { name: string; mimeType: string; buffer: Buffer }) => {
    const chooser = page.waitForEvent("filechooser");
    await page.getByRole("toolbar", { name: "Workbook" }).getByRole("button", { name: "Open" }).click();
    await (await chooser).setFiles(file);
  };
  await pick({ name: "stock.csv", mimeType: "text/csv", buffer: Buffer.from("part,count\nbolt,4\nnut,=B2*2\n") });
  await expect(name).toHaveValue("stock");
  expect((await download("CSV, this sheet")).bytes.toString()).toContain("nut,8");

  await pick({ name: "back.xlsx", mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", buffer: excel.bytes });
  await expect(name).toHaveValue("back");
  expect((await download("CSV, this sheet")).bytes.toString()).toContain("Total,1750");
  expect(errors).toEqual([]);
});
