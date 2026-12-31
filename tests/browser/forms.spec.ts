import { expect, test } from "./setup";

test("a form is built, filled in, added to from a file and kept", async ({ page }) => {
  await page.goto("/edit/formbuilder#f=new");
  await page.getByRole("textbox", { name: "Form title" }).fill("Lunch");
  await page.getByRole("button", { name: "Fill in" }).click();
  await page.getByRole("button", { name: "Send answer" }).click();
  await expect(page.getByText("This one is needed.").first()).toBeVisible();
  await page.getByRole("textbox", { name: "Your name" }).fill("Ann");
  await page.getByRole("radiogroup", { name: /How was/ }).getByRole("radio", { name: "4" }).click();
  await page.getByRole("checkbox", { name: "The notes" }).click();
  await page.getByRole("button", { name: "Send answer" }).click();
  await page.getByRole("button", { name: "Answers (1)" }).click();
  await expect(page.getByText("Ann", { exact: true })).toBeVisible();

  // The saved web page collects an answer on its own, and the builder reads its file.
  await page.getByRole("button", { name: "Build" }).click();
  const saving = page.waitForEvent("download");
  await page.getByRole("button", { name: "Save as web page" }).click();
  const made = await (await saving).path();
  const other = await page.context().newPage();
  await other.setContent((await import("node:fs")).readFileSync(made, "utf8"));
  await other.getByLabel("Your name *").fill("Bo");
  await other.getByRole("radio", { name: "5" }).check();
  const answering = other.waitForEvent("download");
  await other.getByRole("button", { name: "Save my answers" }).click();
  const answer = await (await answering).path();
  await other.close();

  await page.getByRole("button", { name: "Answers (1)" }).click();
  const choosing = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Add answer files" }).click();
  await (await choosing).setFiles({ name: "answer.json", mimeType: "application/json", buffer: (await import("node:fs")).readFileSync(answer) });
  await expect(page.getByRole("button", { name: "Answers (2)" })).toBeVisible();

  await expect(page.getByText("Saved on this device")).toBeVisible();
  await page.goto("/files");
  await page.getByRole("link", { name: "Untitled form" }).click();
  await expect(page.getByRole("button", { name: "Answers (2)" })).toBeVisible();
});
