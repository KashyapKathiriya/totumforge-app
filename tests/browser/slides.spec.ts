import { readFile } from "node:fs/promises";
import { expect, open, test, savedAs } from "./setup";

test("Slides: typed into, kept, presented, and saved as PowerPoint", async ({ page, browserName }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await open(page, "/tools/presentation");
  const slides = page.getByRole("list", { name: "Slides" }).getByRole("button");
  await expect(slides).toHaveCount(4);

  await page.getByRole("button", { name: "Add slide" }).click();
  await expect(slides).toHaveCount(5);
  await page.locator(".sl-stage").getByRole("button", { name: /^Title:/ }).click();
  await page.getByRole("textbox", { name: "Title" }).fill("Next steps");
  await page.keyboard.press("Escape");
  await page.locator(".sl-stage").getByRole("button", { name: /^One point to a line:/ }).click();
  const body = page.getByRole("textbox", { name: "One point to a line" });
  await body.fill("Order wood\nSand it");
  await body.press("Tab");
  await expect(body).toHaveValue("Order wood\n\tSand it");
  await body.press("Escape");
  await page.waitForTimeout(600);

  await page.reload();
  await expect(page.getByRole("button", { name: "Slide 2: Next steps" })).toBeVisible();
  await page.getByRole("button", { name: "Slide 2: Next steps" }).click();

  await page.getByRole("button", { name: "Present" }).click();
  const show = page.getByRole("dialog", { name: "Slideshow" });
  await expect(show.getByText("Sand it")).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await expect(show.getByText("3 / 5")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(show).toHaveCount(0);

  const waiting = page.waitForEvent("download");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  const file = await waiting;
  expect(file.suggestedFilename()).toBe(savedAs("Workshop plan.pptx", browserName));
  const bytes = await readFile(await file.path());

  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("toolbar", { name: "Presentation" }).getByRole("button", { name: "Open" }).click();
  await (await chooser).setFiles({ name: "talk.md", mimeType: "text/markdown", buffer: Buffer.from("# Talk\n\n## Point\n- one\n") });
  await expect(slides).toHaveCount(2);
  const again = page.waitForEvent("filechooser");
  await page.getByRole("toolbar", { name: "Presentation" }).getByRole("button", { name: "Open" }).click();
  await (await again).setFiles({ name: "back.pptx", mimeType: "application/vnd.openxmlformats-officedocument.presentationml.presentation", buffer: bytes });
  await expect(slides).toHaveCount(5);
  expect(errors).toEqual([]);
});
