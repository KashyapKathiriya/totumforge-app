import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { makeStorage, openTab, settled, type Storage } from "./tabs";

vi.setConfig({ testTimeout: 20_000 });

const dir = dirname(createRequire(import.meta.url).resolve("@ironcalc/wasm/package.json"));
let wasm: typeof import("@ironcalc/wasm");
let storage: Storage;
/** What loading the engine does next. */
let load: () => Promise<unknown>;
let loads = 0;

beforeAll(async () => {
  wasm = await import("@ironcalc/wasm");
  wasm.initSync({ module: readFileSync(join(dir, "wasm_bg.wasm")) });
});
beforeEach(async () => {
  storage = makeStorage();
  load = async () => {};
  loads = 0;
  for (const name of ["A", "B", "C"]) {
    const model = new wasm.Model(name, "en", "UTC", "en");
    [[name, "2"], ["pear", "4"], ["fig", "=B1*21"]].forEach((row, r) => row.forEach((cell, c) => model.setUserInput(0, r + 1, c + 1, cell)));
    await storage.disk.create("sheet", { id: name, name, content: { name, bytes: model.toBytes(), text: "", charts: [chart(`${name}-chart`)] } });
  }
});
afterEach(() => vi.unstubAllGlobals());

const chart = (id: string) => ({ id, sheet: 0, top: 1, left: 1, bottom: 3, right: 2, type: "bar" as const, title: id });

/** A tab with the spreadsheet's own module, on the real engine. The view opens each file as it is published. */
async function sheetTab() {
  vi.resetModules();
  const tab = await (async () => {
    vi.doMock("@ironcalc/workbook", () => ({ Model: wasm.Model, init: () => (loads++, load()) }));
    return openTab(storage);
  })();
  const book = await import("@/visual/views/sheet-book");
  const show = async (id?: string) => {
    const active = await tab.files.openFile("sheet", id);
    if (active) await book.start(active);
    return book.current.get()!;
  };
  const type = (text: string) => book.current.get()!.model.setUserInput(0, 9, 1, text);
  return { ...tab, book, show, type };
}
async function saved(id: string) {
  const content = (await storage.disk.read(id)) as { bytes: Uint8Array; charts: { id: string }[] };
  const model = wasm.Model.fromBytes(content.bytes, "en");
  return {
    name: (await storage.disk.get(id))!.name,
    first: model.getCellContent(0, 1, 1),
    typed: model.getCellContent(0, 9, 1),
    sum: model.getFormattedCellValue(0, 3, 2),
    charts: content.charts.map((each) => each.id),
  };
}
const untouched = (name: string) => ({ name, first: name, typed: "", sum: "42", charts: [`${name}-chart`] });

describe("a workbook and the file it belongs to", () => {
  it("saves into its own file, even when another file was published first", async () => {
    const { files, book, show, type } = await sheetTab();
    await show("A");
    type("for A");
    // The next file is open, and its workbook is not on screen yet.
    files.slot("sheet").set({ id: "B", content: null, fresh: false, name: "B" });
    book.drain();
    await files.flush();
    expect(await saved("A")).toEqual({ ...untouched("A"), typed: "for A" });
    expect(await saved("B")).toEqual(untouched("B"));
  });

  it("keeps every edit, name and chart in place over twenty switches with no wait", async () => {
    const { files, show, type } = await sheetTab();
    const last: Record<string, string> = { A: "", B: "", C: "" };
    await show("A");
    for (let turn = 0; turn < 20; turn++) {
      type((last["ABC"[turn % 3]!] = `turn ${turn}`));
      await show("ABC"[(turn + 1) % 3]);
    }
    await files.flush();
    for (const name of "ABC") expect(await saved(name)).toEqual({ ...untouched(name), typed: last[name] });
  });

  it("does not put a workbook on screen whose file was left while the engine loaded", async () => {
    const { files, book } = await sheetTab();
    let ready = () => {};
    load = () => new Promise<void>((resolve) => (ready = resolve));
    const a = (await files.openFile("sheet", "A"))!;
    const first = book.start(a);
    const b = (await files.openFile("sheet", "B"))!;
    const second = book.start(b);
    ready();
    await Promise.all([first, second]);
    expect(book.current.get()!.name).toBe("B");
    expect(loads).toBe(1);
  });

  it("tries again to load the engine after a failure", async () => {
    const { files, book } = await sheetTab();
    load = async () => {
      throw new Error("offline");
    };
    const a = (await files.openFile("sheet", "A"))!;
    await expect(book.start(a)).rejects.toThrow("offline");
    load = async () => {};
    await book.start(a);
    expect(book.current.get()!.name).toBe("A");
  });

  it("leaves a workbook it cannot read as it is", async () => {
    await storage.disk.write("A", { name: "A", bytes: new Uint8Array([9, 9, 9]), charts: [] });
    const { files, book } = await sheetTab();
    const a = (await files.openFile("sheet", "A"))!;
    await book.start(a);
    expect(book.current.get()).toBeNull();
    expect(book.unreadable.get()).toBe(a);
    expect(book.drain()).toBe(true);
    await files.flush();
    expect(((await storage.disk.read("A")) as { bytes: Uint8Array }).bytes).toEqual(new Uint8Array([9, 9, 9]));
  });

  it("does not count edits as saved when the workbook could not be packed", async () => {
    const { files, show, type } = await sheetTab();
    const { model } = await show("A");
    type("keep me");
    const pack = model.toBytes.bind(model);
    model.toBytes = () => {
      throw new Error("out of memory");
    };
    expect(await files.openFile("sheet", "B")).toBe(files.slot("sheet").get());
    expect(files.slot("sheet").get()!.id).toBe("A");
    expect(files.stateOf("sheet")).toBe("failed");
    model.toBytes = pack;
    await show("B");
    expect((await saved("A")).typed).toBe("keep me");
  });

  it("gives a renamed workbook its name, before and after it is on screen", async () => {
    const { files, book, show } = await sheetTab();
    const a = (await files.openFile("sheet", "A"))!;
    files.renameFile("sheet", "Early");
    await book.start(a);
    expect(book.current.get()!.name).toBe("Early");
    files.renameFile("sheet", "Later");
    await show("B");
    expect((await saved("A")).name).toBe("Later");
    expect((await saved("B")).name).toBe("B");
  });
});

describe("undo in a passing message", () => {
  const sort = (tab: Awaited<ReturnType<typeof sheetTab>>) => {
    const from = tab.book.current.get()!;
    tab.book.rearrange(from, () => from.model.setUserInput(0, 1, 1, "moved"));
  };

  it("puts the rows back while nothing else has changed", async () => {
    const tab = await sheetTab();
    await tab.show("A");
    sort(tab);
    tab.press();
    await tab.files.flush();
    expect(await saved("A")).toEqual(untouched("A"));
  });

  it("leaves the workbook alone once cells have changed since", async () => {
    const tab = await sheetTab();
    await tab.show("A");
    sort(tab);
    tab.type("later");
    tab.press();
    await tab.files.flush();
    expect(await saved("A")).toMatchObject({ first: "moved", typed: "later" });
    expect(tab.said()).toContain("changed since");
  });

  it("does nothing to another workbook, nor to the same one opened again", async () => {
    const tab = await sheetTab();
    await tab.show("A");
    sort(tab);
    const { undo } = tab.toastMessage.get()!;
    await tab.show("B");
    undo!();
    await tab.show("A");
    undo!();
    await tab.files.flush();
    expect(await saved("B")).toEqual(untouched("B"));
    expect((await saved("A")).first).toBe("moved");
  });

  it("brings a chart back to its own workbook only, beside charts added since", async () => {
    const tab = await sheetTab();
    const a = await tab.show("A");
    tab.book.removeChart(a, "A-chart");
    const { undo } = tab.toastMessage.get()!;
    tab.book.addChart(tab.book.current.get()!, chart("new"));
    undo!();
    await tab.files.flush();
    expect((await saved("A")).charts).toEqual(["A-chart", "new"]);
    await tab.show("B");
    undo!();
    await tab.files.flush();
    expect((await saved("B")).charts).toEqual(["B-chart"]);
  });

  it("refuses to sort a workbook that is no longer the open one", async () => {
    const tab = await sheetTab();
    const a = await tab.show("A");
    await tab.show("B");
    expect(() => tab.book.rearrange(a, () => a.model.setUserInput(0, 1, 1, "moved"))).toThrow("no longer open");
    await tab.files.flush();
    expect(await saved("B")).toEqual(untouched("B"));
  });
});

describe("a workbook changed in two tabs", () => {
  it("becomes two files, each with its own cells and charts", async () => {
    const one = await sheetTab();
    await one.show("A");
    const two = await sheetTab();
    await two.show("A");
    one.type("from one");
    two.type("from two");
    await two.files.flush();
    await settled(80);
    await one.files.flush();
    expect((await saved("A")).typed).toBe("from two");
    const copy = (await storage.disk.list({ kind: "sheet" })).find((file) => file.name === "Copy of A")!;
    expect(await saved(copy.id)).toEqual({ ...untouched("A"), name: "Copy of A", typed: "from one" });
    expect(one.book.current.get()!.name).toBe("Copy of A");
  });
});
