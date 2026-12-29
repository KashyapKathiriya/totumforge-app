import { readFile } from "node:fs/promises";
import { ROUTES, routeSlug } from "../../src/engine/convert/graph";
import { DECLARATIONS } from "../../src/engine/registry.generated";
import { expect, open, test } from "./setup";

// Routes through a canvas cannot run in the unit tests. Every one that has a tool page and a sample runs here.
const slugs = new Set(DECLARATIONS.map((tool) => tool.slug));
const pictures = ROUTES.filter((route) => route.read === "image" && slugs.has(routeSlug(route)) && !["avif", "heic"].includes(route.from.id));

for (const route of pictures) {
  test(`${route.from.name} to ${route.to.name}`, async ({ page, browserName }) => {
    test.skip(browserName !== "chromium" && !["png-to-jpg", "pdf-to-png"].includes(routeSlug(route)), "One browser is enough for the whole table.");
    await open(page, `/tools/${routeSlug(route)}`);
    await page.getByRole("button", { name: "Try a sample" }).click();
    await page.getByRole("button", { name: "Run", exact: true }).click();
    const button = page.getByRole("button", { name: /^Download/ }).first();
    await expect(button).toBeEnabled();
    const waiting = page.waitForEvent("download");
    await button.click();
    const file = await waiting;
    expect(file.suggestedFilename()).toMatch(new RegExp(`\\.(${route.to.extensions[0]}|zip)$`));
    expect((await readFile(await file.path())).length).toBeGreaterThan(20);
  });
}

test("Convert anything: offers what the files share, converts them and says why it cannot", async ({ page }) => {
  await open(page, "/tools/convert-anything");
  const choose = async (files: { name: string; mimeType: string; buffer: Buffer }[]) => {
    const waiting = page.waitForEvent("filechooser");
    await page.getByRole("button", { name: "Choose files" }).click();
    await (await waiting).setFiles(files);
  };
  const csv = (name: string) => ({ name, mimeType: "text/csv", buffer: Buffer.from("part,length\nLeg,720\n") });
  await choose([csv("a.csv"), csv("b.csv")]);
  await page.getByRole("button", { name: "Excel", exact: true }).click();
  await expect(page.getByRole("button", { name: "a.xlsx" })).toBeVisible();
  await expect(page.getByRole("button", { name: "b.xlsx" })).toBeVisible();
  const waiting = page.waitForEvent("download");
  await page.getByRole("button", { name: "a.xlsx" }).click();
  expect((await readFile(await (await waiting).path())).subarray(0, 2).toString()).toBe("PK");

  await choose([{ name: "c.srt", mimeType: "application/x-subrip", buffer: Buffer.from("1\n00:00:01,000 --> 00:00:02,000\nHi\n") }]);
  // Subtitles and tables have only Excel in common.
  await expect(page.getByRole("region", { name: "Turn into" }).getByRole("button")).toHaveText(["Excel"]);
  await page.getByRole("button", { name: "Remove a.csv" }).click();
  await page.getByRole("button", { name: "Remove b.csv" }).click();
  await page.getByRole("button", { name: "VTT", exact: true }).click();
  await expect(page.getByRole("button", { name: "c.vtt" })).toBeVisible();
  await choose([{ name: "d.bin", mimeType: "application/octet-stream", buffer: Buffer.from([0, 1, 2, 3]) }]);
  await expect(page.getByText("A file of an unknown kind cannot be converted")).toBeVisible();
  await page.getByRole("button", { name: "Remove d.bin" }).click();
  await expect(page.getByRole("button", { name: "VTT", exact: true })).toBeVisible();
});
