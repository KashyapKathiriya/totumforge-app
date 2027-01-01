import { expect, open, test } from "./setup";

test("speech to text offers the languages of the model chosen", async ({ page }) => {
  await open(page, "/tools/speech-to-text");
  const model = page.getByRole("combobox", { name: "Model" });
  await expect(model).toContainText("TinyASR");
  await expect(page.getByRole("combobox", { name: "Spoken language" })).toContainText("English");
  await page.getByRole("combobox", { name: "Spoken language" }).click();
  await expect(page.getByRole("option", { name: "Hindi" })).toBeVisible();
  await expect(page.getByRole("option", { name: "Swahili" })).toHaveCount(0);
  await page.keyboard.press("Escape");

  await model.click();
  await page.getByRole("option", { name: /Whisper tiny/ }).click();
  await expect(page.getByRole("combobox", { name: "Whisper language" })).toBeVisible();
  await expect(page.getByRole("combobox", { name: "Spoken language" })).toHaveCount(0);
});

test("the speech engine is served with its licence", async ({ request }) => {
  const engine = await request.get("/tinyasr.wasm");
  expect(engine.ok()).toBe(true);
  expect((await engine.body()).subarray(0, 4)).toEqual(Buffer.from([0, 0x61, 0x73, 0x6d]));
  expect(await (await request.get("/tinyasr.LICENSE.txt")).text()).toContain("Apache License");
});
