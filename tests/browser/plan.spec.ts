import { readFile } from "node:fs/promises";
import { expect, open, test, savedAs } from "./setup";

const saveText = async (page: import("@playwright/test").Page, format: string) => {
  await page.getByRole("combobox", { name: "Save as" }).click();
  await page.getByRole("option", { name: format }).click();
  const waiting = page.waitForEvent("download");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  return (await readFile(await (await waiting).path())).toString();
};

test("Gantt chart: a task is added, moved by keyboard and by dragging, and saved", async ({ page }) => {
  await open(page, "/tools/gantt-chart");
  await page.getByRole("button", { name: "Add task" }).click();
  const chosen = page.getByRole("group", { name: "Chosen task" });
  await chosen.getByRole("textbox", { name: "Name" }).fill("Varnish");
  await chosen.getByLabel("Start", { exact: true }).fill("2027-03-01");
  const bar = page.getByRole("button", { name: /^Varnish, 2027-03-01/ });
  await bar.focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowRight");
  await expect(page.getByRole("button", { name: /^Varnish, 2027-03-02, 6 days/ })).toBeVisible();

  const first = page.getByRole("button", { name: /^Clear the space,/ });
  const label = (await first.getAttribute("aria-label"))!;
  await first.scrollIntoViewIfNeeded();
  const box = (await first.locator("rect").first().boundingBox())!;
  await page.mouse.move(box.x + 20, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + 84, box.y + box.height / 2, { steps: 4 });
  await page.mouse.up();
  await expect(first).not.toHaveAttribute("aria-label", label);

  await page.reload();
  expect(await saveText(page, "CSV table")).toContain("Varnish,");
});

test("Roadmap: opens a table and draws its lanes", async ({ page }) => {
  await open(page, "/tools/roadmap");
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Open" }).click();
  await (await chooser).setFiles({ name: "year.csv", mimeType: "text/csv", buffer: Buffer.from("Task,Lane,Start,End\nPilot,Sales,2027-01-01,2027-02-15\nHire,People,2027-02-01,2027-03-01\n") });
  await expect(page.getByRole("button", { name: /^Pilot, 2027-01-01, 46 days/ })).toBeVisible();
  await expect(page.locator(".sch-names")).toContainText("People");
  expect(await saveText(page, "Mermaid")).toContain("section Sales");
});

test("Kanban board: cards are added, moved by keyboard and by dragging, and kept", async ({ page }) => {
  await open(page, "/tools/kanban-board");
  const column = (name: string) => page.getByRole("region", { name });
  await page.getByRole("textbox", { name: "New card in To do" }).fill("Buy glue");
  await page.keyboard.press("Enter");
  const card = column("Doing").getByRole("button", { name: "Buy glue" });
  await column("To do").getByRole("button", { name: "Buy glue" }).press("Alt+ArrowRight");
  await expect(card).toBeFocused();
  await card.dragTo(column("Done"));
  await expect(column("Done").getByRole("button", { name: "Buy glue" })).toBeVisible();
  // A change is written a moment after it is made, and WebKit may not finish a write started as the page goes.
  await page.waitForTimeout(1000);
  await page.reload();
  await expect(column("Done").getByRole("button", { name: "Buy glue" })).toBeVisible();
  expect(await saveText(page, "Markdown")).toMatch(/## Done[\s\S]*- Buy glue/);
});

test("Org chart: built from a table, extended and saved", async ({ page }) => {
  await open(page, "/tools/org-chart");
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Open", exact: true }).click();
  await (await chooser).setFiles({ name: "team.csv", mimeType: "text/csv", buffer: Buffer.from("Name,Title,Manager\nMia,Head,\nNoor,Lead,Mia\n") });
  const noor = page.getByRole("button", { name: /^Noor Lead/ });
  await noor.click();
  await page.getByRole("button", { name: "Add report" }).click();
  await page.getByRole("group", { name: "Chosen person" }).getByRole("textbox", { name: "Name" }).fill("Oli");
  await expect(page.getByRole("button", { name: /^Oli/ })).toBeVisible();
  await page.reload();
  expect(await saveText(page, "CSV table")).toContain("Oli,,Noor");
});

test("SWOT: a card is added to its box and saved as a picture", async ({ page, browserName }) => {
  await open(page, "/tools/swot-analysis");
  await page.getByRole("textbox", { name: "New card in Threats" }).fill("A new rival");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("region", { name: "Threats" }).getByRole("button", { name: "A new rival" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Add column" })).toHaveCount(0);
  const waiting = page.waitForEvent("download");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  expect((await waiting).suggestedFilename()).toBe(savedAs("SWOT analysis.png", browserName));
});
