import { expect, test } from "./setup";

test("a vault is made, filled, locked and unlocked, and keeps nothing readable", async ({ page }) => {
  await page.goto("/edit/passwordvault#f=new");
  await page.getByLabel("Vault password").fill("correct horse battery");
  await page.getByLabel("Type it again").fill("correct horse battery");
  await page.getByRole("button", { name: "Create vault" }).click();
  await page.getByRole("button", { name: "New", exact: true }).click();
  const entry = page.getByRole("form", { name: "Entry" });
  await entry.getByLabel("Title").fill("Mail");
  await entry.getByLabel("Password", { exact: true }).fill("plain-secret-value");
  await entry.getByLabel(/Two-step/).fill("GEZDGNBVGY3TQOJQ");
  await expect(page.getByTestId("code")).toHaveText(/^\d{6}$/);
  await entry.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("navigation", { name: "Entries" })).toContainText("Mail");
  await expect(page.getByText("Saved on this device")).toBeVisible();

  const stored = await page.evaluate(async () => {
    const all: unknown[] = [];
    for (const { name } of await indexedDB.databases()) {
      const db = await new Promise<IDBDatabase>((done) => (indexedDB.open(name!).onsuccess = (e) => done((e.target as IDBOpenDBRequest).result)));
      for (const store of db.objectStoreNames)
        all.push(await new Promise((done) => (db.transaction(store).objectStore(store).getAll().onsuccess = (e) => done((e.target as IDBRequest).result))));
      db.close();
    }
    return JSON.stringify(all) + JSON.stringify(localStorage) + JSON.stringify(sessionStorage);
  });
  expect(stored).not.toContain("plain-secret-value");

  await page.getByRole("button", { name: "Lock" }).click();
  await page.getByLabel("Vault password").fill("wrong password here");
  await page.getByRole("button", { name: "Unlock" }).click();
  await expect(page.locator(".pv-problem")).toContainText("wrong");
  await page.getByLabel("Vault password").fill("correct horse battery");
  await page.getByRole("button", { name: "Unlock" }).click();
  await expect(page.getByRole("navigation", { name: "Entries" })).toContainText("Mail");
});
