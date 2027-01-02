import type { Page } from "@playwright/test";
import { expect, open, test } from "./setup";

/** What is in the browser's storage, read without the app. */
interface Stored {
  id: string;
  name: string;
  text: string;
  bytes: number[];
}
const stored = (page: Page) =>
  page.evaluate(async () => {
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open("totumforge-workspace");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const all = <T,>(table: string) => new Promise<T[]>((resolve) => (database.transaction(table).objectStore(table).getAll().onsuccess = (event) => resolve((event.target as IDBRequest<T[]>).result)));
    const keys = await new Promise<IDBValidKey[]>((resolve) => (database.transaction("content").objectStore("content").getAllKeys().onsuccess = (event) => resolve((event.target as IDBRequest<IDBValidKey[]>).result)));
    const files = await all<{ id: string; name: string }>("files");
    const content = await all<{ text?: string; bytes?: Uint8Array }>("content");
    database.close();
    return files.map(({ id, name }) => {
      const held = content[keys.indexOf(id)];
      return { id, name, text: held?.text ?? "", bytes: [...(held?.bytes ?? [])] };
    });
  }) as Promise<Stored[]>;
const byName = async (page: Page, name: string) => (await stored(page)).find((file) => file.name === name)!;

const fileName = (page: Page) => page.getByRole("textbox", { name: "File name" });
const go = (page: Page, id: string) => page.evaluate((id) => void (location.hash = `f=${id}`), id);

/** Types into the first empty cell under the table, which is in view at every size used here. */
async function type(page: Page, text: string, enter = true) {
  const grid = (await page.locator(".ss-grid canvas").first().boundingBox())!;
  await page.mouse.click(grid.x + 90, grid.y + 180);
  await page.keyboard.type(text);
  if (enter) await page.keyboard.press("Enter");
}

/** Three workbooks, each with its own words. Gives their ids by name. */
async function seed(page: Page) {
  await open(page, "/files");
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Import a file" }).click();
  await (await chooser).setFiles(["Ash", "Birch", "Cedar"].map((name) => ({ name: `${name}.csv`, mimeType: "text/csv", buffer: Buffer.from(`${name},2\nsum,=B1*21\n`) })));
  // The first import also loads the engine, which takes a while on a slow machine.
  await expect(page.locator(".ws-rows .ws-name > span")).toHaveCount(3, { timeout: 20_000 });
  return Object.fromEntries((await stored(page)).map((file) => [file.name, file.id])) as Record<"Ash" | "Birch" | "Cedar", string>;
}
async function openSheet(page: Page, id: string, name: string) {
  await open(page, `/edit/sheet#f=${id}`);
  await expect(fileName(page)).toHaveValue(name);
  await expect(page.locator(".ss-grid canvas").first()).toBeVisible();
  // The grid takes a moment to listen for keys after it is drawn.
  await page.waitForTimeout(500);
}

test("twenty quick switches between workbooks leave every change in its own file", async ({ page }) => {
  test.slow();
  const ids = await seed(page);
  const names = ["Ash", "Birch", "Cedar"] as const;
  await openSheet(page, ids.Ash, "Ash");
  const last: Record<string, string> = {};
  for (let turn = 0; turn < 20; turn++) {
    const [name, next] = [names[turn % 3]!, names[(turn + 1) % 3]!];
    last[name] = `${name.toLowerCase()}-turn-${turn}`;
    await type(page, last[name]!);
    await go(page, ids[next]);
    await expect(fileName(page)).toHaveValue(next);
    await expect(page.locator(".ss-grid canvas").first()).toBeVisible();
    await page.waitForTimeout(150);
  }
  await page.waitForTimeout(1500);
  await page.reload();
  const files = await stored(page);
  expect(files.map((file) => file.name).sort()).toEqual([...names]);
  for (const name of names) {
    const { text, id } = files.find((file) => file.name === name)!;
    expect(id).toBe(ids[name]);
    expect(text).toContain(`${name} 2 sum 42`);
    expect(text).toContain(last[name]);
    for (const other of names) if (other !== name) expect(text, `${other} in ${name}`).not.toContain(`${other.toLowerCase()}-turn`);
  }
});

test("a cell still being typed in is kept when another workbook is opened, and when going back", async ({ page }) => {
  const ids = await seed(page);
  await openSheet(page, ids.Ash, "Ash");
  await type(page, "half typed", false);
  await go(page, ids.Birch);
  await expect(fileName(page)).toHaveValue("Birch");
  await expect.poll(async () => (await byName(page, "Ash")).text).toContain("half typed");
  expect((await byName(page, "Birch")).text).not.toContain("half typed");

  // Leaving the editor for another page of the app.
  await page.getByRole("link", { name: "Back to files" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("All files");
  await page.getByRole("link", { name: "Cedar" }).first().click();
  await expect(fileName(page)).toHaveValue("Cedar");
  await page.waitForTimeout(500);
  await type(page, "going back", false);
  await page.goBack();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("All files");
  await expect.poll(async () => (await byName(page, "Cedar")).text).toContain("going back");
});

test("New makes a file of its own and leaves the open workbook alone", async ({ page }) => {
  const ids = await seed(page);
  await openSheet(page, ids.Ash, "Ash");
  await type(page, "before new", false);
  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("group", { name: "File" }).getByRole("button", { name: "New" }).click();
  await expect(fileName(page)).toHaveValue(/^Untitled/);
  await expect(page).not.toHaveURL(new RegExp(ids.Ash));
  await expect(page).toHaveURL(/#f=[\w-]{8,}/);
  expect((await byName(page, "Ash")).text).toContain("before new");
  expect(await stored(page)).toHaveLength(4);
});

test("Undo from one workbook does nothing to the next one", async ({ page }) => {
  const ids = await seed(page);
  await openSheet(page, ids.Ash, "Ash");
  await page.getByRole("button", { name: "Sort and filter" }).click();
  await page.getByRole("dialog", { name: "Sort and filter" }).getByRole("button", { name: "Sort A to Z" }).click();
  const undo = page.getByRole("button", { name: "Undo", exact: true }).last();
  await expect(page.getByText("Rows updated")).toBeVisible();
  await go(page, ids.Birch);
  await expect(fileName(page)).toHaveValue("Birch");
  await undo.click();
  await page.waitForTimeout(1500);
  expect((await byName(page, "Birch")).text).toBe("Birch 2 sum 42");
  await expect(page.getByText("no longer open")).toBeVisible();
});

test("a workbook that cannot be saved stays open, with its address, until the person leaves it", async ({ page }) => {
  const ids = await seed(page);
  await openSheet(page, ids.Ash, "Ash");
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    Object.assign(window, { room: () => (IDBObjectStore.prototype.put = put) });
    IDBObjectStore.prototype.put = () => {
      throw new DOMException("No room", "QuotaExceededError");
    };
  });
  await type(page, "no room");
  await go(page, ids.Birch);
  await expect(page.getByText("could not be saved")).toBeVisible();
  await expect(fileName(page)).toHaveValue("Ash");
  await expect(page).toHaveURL(new RegExp(ids.Ash));
  await expect(page.locator(".ws-state")).toHaveText("Not saved");

  await page.getByRole("button", { name: "Leave anyway" }).click();
  await expect(fileName(page)).toHaveValue("Birch");
  await expect(page).toHaveURL(new RegExp(ids.Birch));
  // With room again, the change that was held is written by itself.
  await page.evaluate(() => (window as unknown as { room: () => void }).room());
  await go(page, ids.Cedar);
  await expect(fileName(page)).toHaveValue("Cedar");
  await expect.poll(async () => (await byName(page, "Ash")).text).toContain("no room");
  expect((await byName(page, "Birch")).text).toBe("Birch 2 sum 42");
});

test("a workbook that cannot be read is left as it was", async ({ page }) => {
  const ids = await seed(page);
  await page.evaluate(async (id) => {
    const database = await new Promise<IDBDatabase>((resolve) => (indexedDB.open("totumforge-workspace").onsuccess = (event) => resolve((event.target as IDBOpenDBRequest).result)));
    const transaction = database.transaction("content", "readwrite");
    transaction.objectStore("content").put({ name: "Ash", bytes: new Uint8Array([9, 9, 9, 9]), text: "Ash" }, id);
    await new Promise((resolve) => (transaction.oncomplete = resolve));
    database.close();
  }, ids.Ash);
  await open(page, `/edit/sheet#f=${ids.Ash}`);
  await expect(page.getByRole("heading", { name: "This workbook could not be read" })).toBeVisible();
  await page.waitForTimeout(1500);
  expect((await byName(page, "Ash")).bytes).toEqual([9, 9, 9, 9]);
  await page.getByRole("button", { name: "New workbook" }).click();
  await expect(fileName(page)).toHaveValue(/^Untitled/);
  await expect(page.locator(".ss-grid canvas").first()).toBeVisible();
  expect((await byName(page, "Ash")).bytes).toEqual([9, 9, 9, 9]);
});

test("the same workbook changed in two tabs at once becomes two files", async ({ page, context }) => {
  const ids = await seed(page);
  await openSheet(page, ids.Ash, "Ash");
  const other = await context.newPage();
  await openSheet(other, ids.Ash, "Ash");
  // Held back here, so that the other tab saves first.
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    Object.assign(window, { room: () => (IDBObjectStore.prototype.put = put) });
    IDBObjectStore.prototype.put = () => {
      throw new DOMException("No room", "QuotaExceededError");
    };
  });
  await page.bringToFront();
  await type(page, "from the first");
  await expect(page.locator(".ws-state")).toHaveText("Not saved");
  await other.bringToFront();
  await type(other, "from the second");
  await expect.poll(async () => (await byName(other, "Ash")).text).toContain("from the second");
  await page.bringToFront();
  await page.evaluate(() => {
    (window as unknown as { room: () => void }).room();
    dispatchEvent(new Event("pagehide"));
  });
  await expect(fileName(page)).toHaveValue("Copy of Ash");
  await expect.poll(async () => (await byName(page, "Copy of Ash"))?.text).toContain("from the first");
  const ash = await byName(page, "Ash");
  expect(ash.text).toContain("from the second");
  expect(ash.text).not.toContain("from the first");
  // The address names the copy, and the original is one press away.
  await expect(page).toHaveURL(new RegExp((await byName(page, "Copy of Ash")).id));
  await page.getByRole("button", { name: "Open the original" }).click();
  await expect(fileName(page)).toHaveValue("Ash");
  await expect(page).toHaveURL(new RegExp(ids.Ash));
});

test("two tabs that close at once, before either has saved, both keep their work", async ({ page, context }) => {
  const ids = await seed(page);
  const other = await context.newPage();
  await openSheet(other, ids.Ash, "Ash");
  await openSheet(page, ids.Ash, "Ash");
  for (const [tab, text] of [[page, "from the first"], [other, "from the second"]] as const) {
    await tab.bringToFront();
    await type(tab, text, false);
    // No answer comes to anything read from here on, as when the page is gone. So an ordinary save cannot finish.
    await tab.evaluate(() => void (IDBObjectStore.prototype.get = () => ({}) as IDBRequest));
  }
  await Promise.all([page.goto("/about"), other.goto("/about")]);
  for (let visit = 0; visit < 2; visit++) {
    await open(page, "/files");
    await expect(page.locator(".ws-rows .ws-name > span")).toHaveCount(4);
    const files = (await stored(page)).filter((file) => /Ash$/.test(file.name));
    expect(files.map((file) => file.name).sort()).toEqual(["Ash", "Copy of Ash"]);
    for (const text of ["from the first", "from the second"]) expect(files.filter((file) => file.text.includes(text)), text).toHaveLength(1);
  }
});

test("starring a workbook in the list while it is changed in another tab undoes neither", async ({ page, context }) => {
  const ids = await seed(page);
  const other = await context.newPage();
  await openSheet(other, ids.Ash, "Ash");
  await page.bringToFront();
  await page.locator(".ws-rows li").filter({ has: page.getByRole("link", { name: "Ash", exact: true }) }).locator("button[popovertarget]").click();
  // The other tab's save, put in the queue between what this tab reads and what it writes.
  await page.evaluate((id) => {
    const real = IDBDatabase.prototype.transaction;
    IDBDatabase.prototype.transaction = function (this: IDBDatabase, ...given: Parameters<typeof real>) {
      if (given[1] === "readwrite") {
        IDBDatabase.prototype.transaction = real;
        const files = real.call(this, "files", "readwrite").objectStore("files");
        const found = files.get(id);
        found.onsuccess = () => files.put({ ...found.result, revision: "theirs" }, id);
      }
      return real.apply(this, given);
    };
  }, ids.Ash);
  await page.getByRole("button", { name: "Star", exact: true }).click();
  const meta = () =>
    page.evaluate(
      (id) =>
        new Promise<{ starred: boolean; revision: string }>((resolve) => {
          indexedDB.open("totumforge-workspace").onsuccess = (event) => {
            const database = (event.target as IDBOpenDBRequest).result;
            database.transaction("files").objectStore("files").get(id).onsuccess = (found) => {
              resolve((found.target as IDBRequest).result);
              database.close();
            };
          };
        }),
      ids.Ash,
    );
  await expect.poll(async () => (await meta()).starred).toBe(true);
  expect((await meta()).revision).toBe("theirs");
});

test("what is typed in the formula bar is kept when another workbook is opened, and when the site is left", async ({ page }) => {
  const ids = await seed(page);
  await openSheet(page, ids.Ash, "Ash");
  const bar = async (text: string) => {
    const grid = (await page.locator(".ss-grid canvas").first().boundingBox())!;
    await page.mouse.click(grid.x + 90, grid.y + 180);
    const box = (await page.locator(".ss-grid .ic-editor-container").first().boundingBox())!;
    await page.mouse.click(box.x + 40, box.y + box.height / 2);
    await page.keyboard.type(text);
  };
  await bar("typed in the bar");
  await go(page, ids.Birch);
  await expect(fileName(page)).toHaveValue("Birch");
  await expect.poll(async () => (await byName(page, "Ash")).text).toContain("typed in the bar");
  await page.waitForTimeout(500);
  await bar("left in the bar");
  await page.goto("/about");
  await open(page, "/files");
  await expect.poll(async () => (await byName(page, "Birch")).text).toContain("left in the bar");
  expect(await stored(page)).toHaveLength(3);
});

test("the spreadsheet tool page keeps its work when it is left at once", async ({ page }) => {
  await seed(page);
  await open(page, "/tools/spreadsheet");
  const name = page.getByRole("textbox", { name: "Workbook name" });
  await expect(name).toHaveValue(/Ash|Birch|Cedar/);
  const was = await name.inputValue();
  await page.waitForTimeout(500);
  await page.getByRole("toolbar", { name: "Workbook" }).getByRole("button", { name: "New" }).click();
  await expect(name).toHaveValue(/^Untitled/);
  await page.waitForTimeout(500);
  await type(page, "left at once", false);
  await page.getByRole("link", { name: "TotumForge" }).first().click();
  await expect(page).not.toHaveURL(/spreadsheet/);
  await expect.poll(async () => (await stored(page)).filter((file) => file.text.includes("left at once")).map((file) => file.name)).toEqual(["Untitled spreadsheet"]);
  expect((await byName(page, was)).text).toBe(`${was} 2 sum 42`);
});

test("the bench and the tool page share one workbook, and leaving the site at once keeps the last cell", async ({ page }) => {
  await seed(page);
  await open(page, "/tools/spreadsheet");
  const was = await page.getByRole("textbox", { name: "Workbook name" }).inputValue();
  await page.waitForTimeout(500);
  await type(page, "on the page");
  await page.getByRole("button", { name: "Pin to bench" }).click();
  await page.getByRole("link", { name: "TotumForge" }).first().click();
  await page.getByRole("tab", { name: /Spreadsheet/ }).click();
  const bench = page.locator(".on-bench:visible .ss-grid canvas").first();
  await expect(bench).toBeVisible();
  await page.waitForTimeout(500);
  const grid = (await bench.boundingBox())!;
  await page.mouse.click(grid.x + 90, grid.y + 130);
  await page.keyboard.type("on the bench");
  // A full load of another page, with the cell still open.
  await page.goto("/about");
  // What was cut off is put back at the next visit to the files.
  await open(page, "/files");
  await expect.poll(async () => (await byName(page, was)).text).toContain("on the bench");
  expect((await byName(page, was)).text).toContain("on the page");
  expect(await stored(page)).toHaveLength(3);
});

test("a save from another tab that lands just before this one is still noticed", async ({ page }) => {
  const ids = await seed(page);
  await openSheet(page, ids.Ash, "Ash");
  // Another tab's write, put in the queue right before this tab's own, after this tab has looked at the file.
  await page.evaluate((id) => {
    const real = IDBDatabase.prototype.transaction;
    IDBDatabase.prototype.transaction = function (this: IDBDatabase, ...given: Parameters<typeof real>) {
      if (given[1] === "readwrite") {
        IDBDatabase.prototype.transaction = real;
        const files = real.call(this, "files", "readwrite").objectStore("files");
        const found = files.get(id);
        found.onsuccess = () => files.put({ ...found.result, revision: "theirs" }, id);
      }
      return real.apply(this, given);
    };
  }, ids.Ash);
  await type(page, "mine");
  await expect(fileName(page)).toHaveValue("Copy of Ash");
  expect((await byName(page, "Copy of Ash")).text).toContain("mine");
  expect((await byName(page, "Ash")).text).toBe("Ash 2 sum 42");
});

test("a workbook asked for in the address of another editor is not touched, and can be opened in its own", async ({ page }) => {
  const ids = await seed(page);
  const before = await byName(page, "Ash");
  await open(page, `/edit/latex#f=${ids.Ash}`);
  const source = page.getByRole("textbox", { name: "LaTeX source" });
  await expect(source).toBeVisible();
  await expect(fileName(page)).not.toHaveValue("Ash");
  await expect(page).not.toHaveURL(new RegExp(ids.Ash));
  const there = page.getByRole("button", { name: "Open it there" });
  await expect(there).toBeVisible();
  await source.fill("latex from the wrong editor");
  // It is saved, in a file of its own, which the address then names.
  await expect(page).toHaveURL(/#f=[\w-]{8,}/);
  await expect(page.locator(".ws-state")).toHaveText("Saved on this device");
  expect(await byName(page, "Ash")).toEqual(before);
  expect(await stored(page)).toHaveLength(4);

  // The same with a paper open, this time going on to the workbook.
  const own = page.url();
  await go(page, ids.Ash);
  await expect(there).toBeVisible();
  await expect(page).toHaveURL(own);
  await expect(source).toHaveValue("latex from the wrong editor");
  await there.click();
  await expect(page).toHaveURL(new RegExp(`/edit/sheet#f=${ids.Ash}`));
  await expect(fileName(page)).toHaveValue("Ash");
  await expect(page.locator(".ss-grid canvas").first()).toBeVisible();
  expect(await byName(page, "Ash")).toEqual(before);
});
