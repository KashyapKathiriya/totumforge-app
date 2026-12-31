import { expect, test } from "@playwright/test";

// The export must work with no server behind it: files load, tools run in their worker, and pages change in place.
test("the static export runs on its own", async ({ page }) => {
  const problems: string[] = [];
  page.on("console", (message) => message.type() === "error" && problems.push(message.text()));
  page.on("response", (response) => response.status() >= 400 && problems.push(`${response.status()} ${response.url()}`));

  await page.goto("/tools/json-formatter");
  await page.getByRole("button", { name: "Try a sample" }).click();
  await expect(page.getByRole("button", { name: /^Copy/ }).first()).toBeEnabled();

  await page.evaluate(() => Object.assign(window, { stayed: true }));
  await page.locator("a[href='/files']:visible").first().click();
  await expect(page).toHaveURL(/\/files$/);
  expect(await page.evaluate(() => "stayed" in window)).toBe(true);

  for (const path of ["/", "/tools", "/edit/flowchart", "/settings"]) {
    await page.goto(path);
    await expect(page.locator("main")).toBeVisible();
  }
  expect(problems).toEqual([]);
});
