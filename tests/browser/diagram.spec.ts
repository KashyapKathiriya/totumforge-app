import { readFile } from "node:fs/promises";
import { expect, open, test } from "./setup";

test("Mind map: built by keyboard, kept after a reload, outlined, undone and saved", async ({ page }) => {
  await open(page, "/tools/mind-map");
  const map = page.getByRole("application");
  const topic = (name: string) => map.getByRole("treeitem", { name, exact: true });
  const text = page.getByRole("textbox", { name: "Topic text" });
  await expect(topic("Plan the workshop")).toBeVisible();

  await topic("Tools").click();
  await page.keyboard.press("Tab");
  await text.fill("Mallet");
  await text.press("Enter");
  await page.keyboard.press("Enter");
  await text.fill("Rasp");
  await text.press("Enter");
  await expect(topic("Rasp")).toHaveAttribute("aria-selected", "true");
  // A topic left empty is not kept.
  await page.keyboard.press("Enter");
  await text.press("Escape");
  await expect(map.getByRole("treeitem", { name: "Empty topic" })).toHaveCount(0);

  await page.reload();
  await expect(topic("Mallet")).toBeVisible();
  await topic("Mallet").click();
  await page.keyboard.press("Delete");
  await expect(topic("Mallet")).toHaveCount(0);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(topic("Mallet")).toBeVisible();

  await page.getByRole("button", { name: "Outline" }).click();
  const outline = page.getByRole("textbox", { name: "Outline" });
  await outline.fill("# Garden\n- Beds\n  - Beans");
  await expect(topic("Beans")).toBeVisible();

  const waiting = page.waitForEvent("download");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  const file = await waiting;
  expect(file.suggestedFilename()).toBe("Garden.png");
  expect((await readFile(await file.path())).subarray(1, 4).toString()).toBe("PNG");
});
