import { expect, open, test } from "./setup";

// The real picker cannot be driven, so the browser's private folder stands in for one the person picks.
test("backups and copies are written to a chosen folder after changes", async ({ page, browserName }) => {
  // Only Chromium has a folder picker, and Safari has no stand-in that can be written this way. The test below covers the others.
  test.skip(browserName !== "chromium", "The browser has no folder picker");
  await page.addInitScript(() => {
    Object.assign(window, {
      showDirectoryPicker: async () => (await navigator.storage.getDirectory()).getDirectoryHandle("picked", { create: true }),
    });
  });
  await page.goto("/edit/markdown#f=new");
  await page.getByRole("textbox").first().fill("# Kept in a folder");
  await expect(page.getByText("Saved on this device")).toBeVisible();

  await page.goto("/edit/sheet#f=new");
  await expect(page.getByText("Saved on this device")).toBeVisible();
  await page.goto("/edit/deck#f=new");
  await expect(page.getByText("Saved on this device")).toBeVisible();

  await open(page, "/settings");
  await page.getByRole("switch", { name: /Also keep copies/ }).click();
  await page.getByRole("button", { name: "Choose a folder" }).click();
  await expect(page.getByRole("region", { name: "Backup folder" }).getByRole("status")).toContainText("Last written");

  const found = await page.evaluate(async () => {
    const list = async (folder: FileSystemDirectoryHandle) => {
      const names: string[] = [];
      for await (const name of (folder as unknown as { keys(): AsyncIterable<string> }).keys()) names.push(name);
      return names;
    };
    const picked = await (await navigator.storage.getDirectory()).getDirectoryHandle("picked");
    return { top: await list(picked), files: await list(await picked.getDirectoryHandle("files")) };
  });
  expect(found.top.filter((name) => name.endsWith(".totum"))).toHaveLength(1);
  expect(found.files.map((name) => name.split(".").pop()).sort()).toEqual(["md", "pptx", "xlsx"]);
  await page.getByRole("button", { name: "Stop" }).click();
  await expect(page.getByRole("button", { name: "Choose a folder" })).toBeVisible();
});

test("a browser with no folder picker says so and offers none", async ({ page }) => {
  await page.addInitScript(() => Reflect.deleteProperty(window, "showDirectoryPicker"));
  await open(page, "/settings");
  await expect(page.getByText("needs Chrome or Edge")).toBeVisible();
  await expect(page.getByRole("button", { name: "Choose a folder" })).toBeHidden();
});
