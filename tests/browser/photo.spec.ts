import { expect, open, test } from "./setup";

test("the photo editor takes a social size and asks before it downloads a model", async ({ page }) => {
  await open(page, "/tools/photo-editor");
  await page.getByRole("combobox", { name: "Page size" }).click();
  await page.getByRole("option", { name: /Story or reel/ }).click();
  await expect(page.getByRole("spinbutton", { name: "Page height" })).toHaveValue("1920");

  const choosing = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Add picture" }).click();
  const dot = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhWpRVQAAAABJRU5ErkJggg==";
  await (await choosing).setFiles({ name: "dot.png", mimeType: "image/png", buffer: Buffer.from(dot, "base64") });
  await page.getByRole("button", { name: "Person" }).click();
  await expect(page.getByRole("dialog")).toContainText("huggingface.co");
  await page.getByRole("button", { name: "Not now" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
});
