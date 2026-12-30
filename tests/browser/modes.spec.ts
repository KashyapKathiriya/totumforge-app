import AxeBuilder from "@axe-core/playwright";
import { expect, open, test } from "./setup";

test.use({ power: false });

const audit = async (page: import("@playwright/test").Page) =>
  (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"]).analyze()).violations.map(
    ({ id, nodes }) => `${id}: ${nodes.map((node) => node.target.join(" ")).join(" | ")}`,
  );

test("simple mode is the default and keeps power features out of the way", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page, "/");
  const power = page.getByRole("banner").getByRole("button", { name: "Power mode" });
  await expect(power).toHaveAttribute("aria-pressed", "false");
  await expect(page.getByRole("navigation", { name: "Sidebar" }).getByRole("link", { name: "Pipelines" })).toBeHidden();
  await expect(page.getByRole("button", { name: "Arrange" })).toBeHidden();

  await open(page, "/tools/password-generator");
  await expect(page.getByRole("button", { name: "Share settings" })).toBeHidden();
  await expect(page.getByLabel("Preset")).toBeHidden();

  await open(page, "/settings");
  await expect(page.getByRole("slider", { name: "Text size" })).toBeHidden();
  await expect(page.getByRole("heading", { name: "Home page" })).toBeHidden();
  await expect(page.getByRole("group", { name: "Modes" }).getByRole("button", { name: /^Simple/ })).toHaveAttribute("aria-pressed", "true");
  for (const theme of ["light", "dark"]) {
    await page.evaluate((t) => document.documentElement.setAttribute("data-theme", t), theme);
    expect(await audit(page)).toEqual([]);
  }
});

test("power mode shows everything, and stays on after a reload", async ({ page }) => {
  await open(page, "/settings");
  await page.getByRole("banner").getByRole("button", { name: "Power mode" }).click();
  await expect(page.getByRole("banner").getByRole("button", { name: "Power mode" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("slider", { name: "Text size" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Home page" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Sidebar" }).getByRole("link", { name: "Pipelines" })).toBeVisible();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-power", "on");
  await open(page, "/tools/password-generator");
  await expect(page.getByRole("button", { name: "Share settings" })).toBeVisible();

  // Ctrl+K can turn it off again.
  await page.keyboard.press("Control+k");
  await page.keyboard.type("power mode");
  await page.getByRole("option", { name: /Turn power mode off/ }).click();
  await expect(page.locator("html")).toHaveAttribute("data-power", "off");
});
