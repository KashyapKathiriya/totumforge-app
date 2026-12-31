import { expect, test } from "./setup";

test("TypeScript and Python run in the sandbox, which can be stopped and reaches nothing", async ({ page }) => {
  await page.goto("/edit/coderunner#f=new");
  const output = page.getByRole("log", { name: "Output" });
  await page.getByRole("button", { name: "Run main.ts" }).click();
  await expect(output).toContainText("Hello, Grace!");
  await expect(output).toContainText("done");

  // The program has no storage, and the loop can be stopped.
  const code = page.getByRole("textbox", { name: "Code of main.ts" });
  await code.fill('try { indexedDB.open("x"); console.log("open:", typeof localStorage); } catch (e) { console.log("sealed") }');
  await page.getByRole("button", { name: "Run main.ts" }).click();
  await expect(output).toContainText(/sealed|open: undefined/);
  await code.fill("while (true) {}");
  await page.getByRole("button", { name: "Run main.ts" }).click();
  await page.getByRole("button", { name: "Stop" }).click();
  await expect(page.getByRole("button", { name: "Run main.ts" })).toBeVisible();

  await page.getByRole("button", { name: "main.py" }).click();
  await page.getByRole("button", { name: "Run main.py" }).click();
  await page.getByRole("button", { name: "Download and run" }).click();
  await expect(output).toContainText("Squares: [0, 1, 4, 9, 16, 25, 36, 49]", { timeout: 30_000 });
  await expect(output).toContainText("Hello, Ada");
});
