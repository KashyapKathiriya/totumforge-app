import { expect, test } from "./setup";

// The pages left behind stay in the document, hidden. Their styles must not reach the page in front.
test("after an editor, Files keeps the top bar and fills the window", async ({ page }) => {
  await page.setViewportSize({ width: 1536, height: 720 });
  await page.goto("/edit/sheet#f=new");
  await expect(page.getByText("Saved on this device")).toBeVisible();
  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("group", { name: "File" }).getByRole("link", { name: "All files" }).click();
  await expect(page).toHaveURL(/\/files/);
  await expect(page.locator(".topbar")).toBeVisible();
  const gap = () => page.locator(".ws-filters:visible").evaluate((side) => Math.round(Math.abs(window.innerHeight - side.getBoundingClientRect().bottom)));
  await expect.poll(gap).toBeLessThan(2);
  await page.locator(".topbar").getByRole("link", { name: "Guides" }).click();
  await expect(page.locator(".site-foot, .foot-line").first()).toBeVisible();
});
