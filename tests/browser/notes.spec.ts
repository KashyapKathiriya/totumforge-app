import { expect, open, test } from "./setup";

test("notes link to each other", async ({ page }) => {
  await open(page, "/tools/notes");
  await page.getByRole("textbox", { name: "Note", exact: true }).fill("# Start\nSee [[Ideas]].");
  await page.getByRole("button", { name: "Preview" }).click();
  await page.getByRole("region", { name: "Preview" }).getByRole("link", { name: "Ideas" }).click();
  await expect(page.getByRole("textbox", { name: "Note title" })).toHaveValue("Ideas");
  await page.getByRole("group", { name: "Linked from" }).getByRole("button", { name: "Note 1" }).click();
  await expect(page.getByRole("textbox", { name: "Note title" })).toHaveValue("Note 1");
});
