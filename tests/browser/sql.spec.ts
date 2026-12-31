import { expect, test } from "./setup";

test("a database is built, queried, charted, imported into and kept", async ({ page }) => {
  await page.goto("/edit/sqlplayground#f=new");
  await page.getByRole("button", { name: "Run", exact: true }).click();
  const rows = page.getByRole("region", { name: "Rows" });
  await expect(rows).toContainText("2026-02");
  await expect(rows).toContainText("555");
  await page.getByRole("button", { name: "Chart" }).click();
  await expect(page.locator(".sq-sheet svg")).toBeVisible();

  const choosing = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Import CSV or database" }).click();
  await (await choosing).setFiles({ name: "cities.csv", mimeType: "text/csv", buffer: Buffer.from("city,people\nPune,31\nOslo,7") });
  await expect(page.getByRole("status").filter({ hasText: "Imported 2 rows into cities." })).toBeVisible();

  // A query that never ends can be stopped, and the database is still there.
  const sql = page.getByRole("textbox", { name: "SQL" });
  await sql.fill("with recursive n(i) as (select 1 union all select i + 1 from n) select count(*) from n;");
  await sql.press("Control+Enter");
  await page.getByRole("button", { name: "Stop" }).click();
  await expect(page.getByRole("button", { name: "Run", exact: true })).toBeVisible();

  await expect(page.getByText("Saved on this device")).toBeVisible();
  await page.reload();
  await page.getByRole("navigation", { name: "Tables" }).getByRole("button", { name: /^cities/ }).click();
  await expect(rows).toContainText("Oslo");
});
