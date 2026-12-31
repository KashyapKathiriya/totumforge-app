import { expect, test } from "./setup";

test("a LaTeX document is typed, previewed, kept and named in Files", async ({ page }) => {
  await page.goto("/edit/latex#f=new");
  const source = page.getByRole("textbox", { name: "LaTeX source" });
  const preview = page.getByRole("region", { name: "Preview" });
  await expect(preview.getByRole("heading", { name: "Introduction" })).toBeVisible();

  await source.fill("\\section{Results}\\label{r}\nSee section \\ref{r}.\n\\shiny");
  await expect(preview.getByRole("heading", { name: "Results" })).toBeVisible();
  await expect(preview).toContainText("See section 1.");
  await page.getByRole("list", { name: "Problems" }).getByRole("button", { name: /Line 3/ }).click();
  await expect(source).toBeFocused();

  await expect(page.getByText("Saved on this device")).toBeVisible();
  await page.goto("/files");
  await page.getByRole("link", { name: "Untitled LaTeX document" }).click();
  await expect(source).toHaveValue(/Results/);
});
