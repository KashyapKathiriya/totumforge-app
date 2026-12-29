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

test("Flowchart: built from the palette and the keyboard, joined by dragging, typed as Mermaid and opened from draw.io", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await open(page, "/tools/flowchart");
  const canvas = page.locator(".fc-canvas");
  const step = (name: string) => canvas.locator(".react-flow__node").filter({ hasText: name });
  const arrows = canvas.locator(".react-flow__edge");
  await expect(step("In stock?")).toBeVisible();
  await expect(arrows).toHaveCount(5);

  await step("Send it").click();
  await page.getByRole("button", { name: "Add step" }).click();
  await page.getByRole("textbox", { name: "Step text" }).fill("Thank them");
  await page.keyboard.press("Enter");
  await expect(step("Thank them")).toBeVisible();
  await expect(arrows).toHaveCount(6);

  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(step("Thank them")).toHaveCount(0);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(step("Thank them")).toBeVisible();

  // Drag from one shape's handle to another.
  await page.getByRole("button", { name: "Fit the chart" }).click();
  await page.waitForTimeout(300);
  await step("Pack it").hover();
  const from = (await step("Pack it").locator(".react-flow__handle-left").boundingBox())!;
  await page.mouse.move(from.x + 6, from.y + 6);
  await page.mouse.down();
  const to = (await step("Order more").boundingBox())!;
  await page.mouse.move(to.x + to.width / 2, to.y + to.height - 2, { steps: 8 });
  await page.mouse.up();
  await expect(arrows).toHaveCount(7);

  // Moving a shape is kept.
  const before = (await step("Order arrives").boundingBox())!;
  await page.mouse.move(before.x + before.width / 2, before.y + before.height / 2);
  await page.mouse.down();
  await page.mouse.move(before.x + before.width / 2 + 160, before.y + before.height / 2, { steps: 8 });
  await page.mouse.up();
  await page.reload();
  await expect(step("Order arrives")).toBeVisible();
  await expect(arrows).toHaveCount(7);

  await page.getByRole("button", { name: "Text" }).click();
  const text = page.getByRole("textbox", { name: "Mermaid text" });
  await text.fill('flowchart LR\n x["Plant"] -->|"water"| y{"Grown?"}');
  await expect(step("Grown?")).toBeVisible();
  await expect(arrows).toHaveCount(1);
  await expect(canvas.getByText("water")).toBeVisible();

  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Open" }).click();
  await (await chooser).setFiles({
    name: "plan.drawio",
    mimeType: "application/xml",
    buffer: Buffer.from('<mxfile><diagram><mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/><mxCell id="2" value="Dig" style="rounded=0;" vertex="1" parent="1"><mxGeometry x="0" y="0" width="120" height="60" as="geometry"/></mxCell></root></mxGraphModel></diagram></mxfile>'),
  });
  await expect(step("Dig")).toBeVisible();

  await page.getByRole("combobox", { name: "Save as" }).click();
  await page.getByRole("option", { name: "draw.io" }).click();
  const waiting = page.waitForEvent("download");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  const file = await waiting;
  expect(file.suggestedFilename()).toBe("flowchart.drawio");
  expect((await readFile(await file.path())).toString()).toContain('value="Dig"');
  expect(errors).toEqual([]);
});
