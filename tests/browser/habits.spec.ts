import { expect, open, test } from "./setup";

test("a habit is added, ticked and kept", async ({ page }) => {
  await open(page, "/tools/habit-tracker");
  await page.getByRole("textbox", { name: "New habit" }).fill("Walk");
  await page.getByRole("button", { name: "Add habit" }).click();
  await page.getByRole("button", { name: /^Today/ }).click();
  await expect(page.getByText("1 day", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: /^Today/ })).toHaveAttribute("aria-pressed", "true");
});
