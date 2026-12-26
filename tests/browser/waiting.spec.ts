import { expect, open, test } from "./setup";

test("a file tool says how large a file may be before one is chosen", async ({ page }) => {
  await open(page, "/tools/create-zip");
  await expect(page.getByText("Up to 5,000 files and 500 MB together.", { exact: true })).toBeVisible();
  await page.getByText("How large can my files be?").click();
  await expect(page.getByText(/Very large files also depend/)).toBeVisible();
});

test("a slow run can be stopped and started again", async ({ page }) => {
  await open(page, "/tools/password-hash");
  await page.getByRole("button", { name: "bcrypt", exact: true }).or(page.getByRole("radio", { name: "bcrypt", exact: true })).click();
  await page.getByRole("spinbutton", { name: "bcrypt cost" }).or(page.getByRole("slider", { name: "bcrypt cost" })).first().fill("15");
  await page.keyboard.press("Enter");
  await page.getByRole("textbox", { name: "Password" }).fill("plane");
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(page.getByText("Stopped. Change the input or run again.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Run again" })).toBeVisible();
});
