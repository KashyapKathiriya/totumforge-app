import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { makeStorage, openTab, settled, type Storage } from "./tabs";

vi.setConfig({ testTimeout: 20_000 });

let storage: Storage;
beforeEach(() => void (storage = makeStorage()));
afterEach(() => vi.unstubAllGlobals());

const sheet = (name: string, content: unknown = name) => storage.disk.create("sheet", { id: name, name, content });
const onDisk = async (id: string) => ({ name: (await storage.disk.get(id))?.name, content: await storage.disk.read(id) });

describe("saving the open files", () => {
  it("saves both of two files of one kind that change before either is written", async () => {
    await sheet("A");
    await sheet("B");
    const { files } = await openTab(storage);
    const a = (await files.openFile("sheet", "A"))!;
    const b = (await files.openFile("sheet", "B"))!;
    files.keep("sheet", Object.assign(a, { content: "A1" }));
    files.keep("sheet", Object.assign(b, { content: "B1" }));
    await files.flush();
    expect([await onDisk("A"), await onDisk("B")]).toEqual([{ name: "A", content: "A1" }, { name: "B", content: "B1" }]);
  });

  it("writes only the newest of several changes to one file", async () => {
    await sheet("A");
    const { files } = await openTab(storage);
    const a = (await files.openFile("sheet", "A"))!;
    for (const content of ["1", "2", "3"]) files.keep("sheet", Object.assign(a, { content }));
    await files.flush();
    expect((await onDisk("A")).content).toBe("3");
  });

  it("says that a write failed, keeps the change, and saves it once there is room", async () => {
    await sheet("A");
    const { files } = await openTab(storage);
    const a = (await files.openFile("sheet", "A"))!;
    storage.refuse = true;
    files.keep("sheet", Object.assign(a, { content: "A1" }));
    expect(await files.flush()).toBe(false);
    expect(files.stateOf("sheet")).toBe("failed");
    storage.refuse = false;
    expect(await files.flush()).toBe(true);
    expect(files.stateOf("sheet")).toBe("saved");
    expect((await onDisk("A")).content).toBe("A1");
  });

  it("still says failed for a file that was left behind unsaved, once another one is open", async () => {
    await sheet("A");
    await sheet("B");
    const { files } = await openTab(storage);
    const a = (await files.openFile("sheet", "A"))!;
    storage.refuse = true;
    files.keep("sheet", Object.assign(a, { content: "A1" }));
    expect(await files.flush()).toBe(false);
    await files.openFile("sheet", "B", { leave: true });
    expect(files.stateOf("sheet")).toBe("failed");
    storage.refuse = false;
    expect(await files.flush()).toBe(true);
    expect(files.stateOf("sheet")).toBe("saved");
  });

  it("does not call a file saved because another one was", async () => {
    await sheet("A");
    await storage.disk.create("markdown", { id: "M", name: "M", content: "m" });
    const { files } = await openTab(storage);
    const a = (await files.openFile("sheet", "A"))!;
    const m = (await files.openFile("markdown", "M"))!;
    storage.before = async () => void (storage.refuse = true);
    files.keep("sheet", Object.assign(a, { content: "A1" }));
    await files.flush();
    // The sheet is refused once more, and then there is room for the other file.
    storage.before = async () => void (storage.refuse = true);
    files.keep("markdown", Object.assign(m, { content: "m1" }));
    const both = files.flush();
    await settled();
    await both;
    expect(files.stateOf("sheet")).toBe("failed");
  });

  it("makes one file when the first attempt to create it lands but reports a failure", async () => {
    const { files } = await openTab(storage);
    const made = (await files.openFile("sheet", "new"))!;
    const write = storage.backend.write;
    storage.backend.write = async (...given) => {
      await write(...given);
      storage.backend.write = write;
      throw new Error("The connection was lost");
    };
    files.keep("sheet", Object.assign(made, { content: "new one", name: "N" }));
    expect(await files.flush()).toBe(false);
    expect(await files.flush()).toBe(true);
    expect((await storage.disk.list()).map((file) => file.name)).toEqual(["N"]);
  });
});

/** A stand-in for a screen that keeps its content in an engine of its own. */
function engine(files: Awaited<ReturnType<typeof openTab>>["files"]) {
  const typed = { text: null as string | null, cell: null as string | null };
  files.holds.set("sheet", {
    commit: () => {
      if (typed.cell !== null) [typed.text, typed.cell] = [typed.cell, null];
    },
    drain: () => {
      const active = files.slot("sheet").get();
      if (typed.text === null || !active) return true;
      files.keep("sheet", Object.assign(active, { content: typed.text }));
      typed.text = null;
      return true;
    },
    busy: () => typed.cell !== null,
    stuck: () => false,
    named: () => {},
  });
  return typed;
}

describe("moving from one file to another", () => {
  beforeEach(async () => {
    for (const name of ["A", "B", "C"]) await sheet(name);
  });

  it("takes what is still in the engine, and in the open cell, before it leaves", async () => {
    const { files } = await openTab(storage);
    const typed = engine(files);
    await files.openFile("sheet", "A");
    typed.cell = "typed last";
    await files.openFile("sheet", "B");
    expect((await onDisk("A")).content).toBe("typed last");
    expect((await onDisk("B")).content).toBe("B");
  });

  it("saves what is typed while the next file is still being read", async () => {
    const { files } = await openTab(storage);
    const typed = engine(files);
    await files.openFile("sheet", "A");
    let read = () => {};
    storage.slow = { id: "B", until: new Promise((resolve) => (read = resolve)) };
    const opening = files.openFile("sheet", "B");
    await settled();
    typed.text = "typed late";
    read();
    await opening;
    expect(files.slot("sheet").get()!.id).toBe("B");
    expect((await onDisk("A")).content).toBe("typed late");
    expect((await onDisk("B")).content).toBe("B");
  });

  it("ends on the file asked for last, when an earlier one is slower to read", async () => {
    const { files } = await openTab(storage);
    await files.openFile("sheet", "A");
    let read = () => {};
    storage.slow = { id: "B", until: new Promise((resolve) => (read = resolve)) };
    const slow = files.openFile("sheet", "B");
    await settled();
    await files.openFile("sheet", "C");
    read();
    expect(await slow).toBeNull();
    expect(files.slot("sheet").get()!.id).toBe("C");
  });

  it("stays on a workbook that could not be saved, until told to leave", async () => {
    const { files, said, press } = await openTab(storage);
    const typed = engine(files);
    const a = await files.openFile("sheet", "A");
    typed.text = "precious";
    storage.refuse = true;
    expect(await files.openFile("sheet", "B")).toBe(a);
    expect(files.slot("sheet").get()).toBe(a);
    expect(said()).toContain("could not be saved");
    press();
    await settled();
    expect(files.slot("sheet").get()!.id).toBe("B");
    // It is still held, and opening it again shows the change and not the older copy on the disk.
    expect((await files.openFile("sheet", "A"))!.content).toBe("precious");
    storage.refuse = false;
    await files.flush();
    expect((await onDisk("A")).content).toBe("precious");
    expect((await onDisk("B")).content).toBe("B");
  });

  it("stays on the open file when the next one cannot be read", async () => {
    const { files } = await openTab(storage);
    const a = await files.openFile("sheet", "A");
    storage.unreadable = "B";
    expect(await files.openFile("sheet", "B")).toBe(a);
    expect(files.slot("sheet").get()).toBe(a);
  });

  it("stops saying that saving failed once files can be read again", async () => {
    const { files } = await openTab(storage);
    storage.unreadable = "A";
    await files.openFile("sheet", "A");
    expect(files.stateOf("sheet")).toBe("failed");
    storage.unreadable = "";
    await files.openFile("sheet", "B");
    expect(files.stateOf("sheet")).toBe("saved");
  });

  it("creates nothing from an import when the open workbook cannot be saved", async () => {
    const { files } = await openTab(storage);
    const typed = engine(files);
    const a = await files.openFile("sheet", "A");
    typed.text = "precious";
    storage.refuse = true;
    expect(await files.openAsNew("sheet", "prices", "p")).toBe(false);
    storage.refuse = false;
    expect(files.slot("sheet").get()).toBe(a);
    expect(await storage.disk.list()).toHaveLength(3);
  });

  it("keeps a slow import as a file, without leaving the file opened since", async () => {
    const { files } = await openTab(storage);
    await files.openFile("sheet", "A");
    const turn = files.begin("sheet");
    await files.openFile("sheet", "C");
    expect(await files.openAsNew("sheet", "prices", "p", turn)).toBe(false);
    expect(files.slot("sheet").get()!.id).toBe("C");
    expect((await storage.disk.list()).map((file) => file.name)).toContain("prices");
  });

  it("takes the last edits when the page is left, and asks first while they are unsaved", async () => {
    const { files, page } = await openTab(storage);
    const typed = engine(files);
    await files.openFile("sheet", "A");
    const leave = () => {
      const event = new Event("beforeunload", { cancelable: true });
      page.dispatchEvent(event);
      return event.defaultPrevented;
    };
    expect(leave()).toBe(false);
    typed.text = "last words";
    expect(leave()).toBe(true);
    page.dispatchEvent(new Event("pagehide"));
    await settled();
    expect((await onDisk("A")).content).toBe("last words");
    expect(leave()).toBe(false);
  });
});

describe("a page that closes before its save is done", () => {
  beforeEach(() => sheet("A"));
  /** The page goes: a write asked for at once still lands, and no answer to a read ever comes. */
  const close = async (tab: Awaited<ReturnType<typeof openTab>>) => {
    const alive = { ...storage.backend };
    const never = () => new Promise<never>(() => {});
    Object.assign(storage.backend, { get: never, all: never, keys: never });
    tab.page.dispatchEvent(new Event("pagehide"));
    await settled();
    Object.assign(storage.backend, alive);
  };

  /** The page goes: what it keeps in one step lands, and no ordinary save does. */
  const onlyRescue = async (tab: Awaited<ReturnType<typeof openTab>>) => {
    const { write } = storage.backend;
    storage.backend.write = async (writes, ...rest) => {
      if (!writes.some(({ key, value }) => key.startsWith("rescue:") && value)) throw new Error("Closing");
      return write(writes, ...rest);
    };
    tab.page.dispatchEvent(new Event("pagehide"));
    await settled();
    storage.backend.write = write;
  };

  it("has the last edits at the next visit", async () => {
    const tab = await openTab(storage);
    const typed = engine(tab.files);
    await tab.files.openFile("sheet", "A");
    typed.cell = "last words";
    await close(tab);
    const next = await openTab(storage);
    expect((await next.files.openFile("sheet", "A"))!.content).toBe("last words");
    expect(await storage.disk.list()).toHaveLength(1);
  });

  it("does not take an earlier save of its own for someone else's", async () => {
    const tab = await openTab(storage);
    const typed = engine(tab.files);
    await tab.files.openFile("sheet", "A");
    typed.text = "first";
    // The page closes while the first save is on its way to the disk, where it still lands.
    storage.before = async () => {
      typed.text = "second";
      void close(tab);
    };
    void tab.files.flush();
    await settled(80);
    expect((await onDisk("A")).content).toBe("first");
    const next = await openTab(storage);
    expect((await next.files.openFile("sheet", "A"))!.content).toBe("second");
    expect(await storage.disk.list()).toHaveLength(1);
  });

  it("has kept its snapshot when it is asked whether it may close, and does without it when it stays", async () => {
    const tab = await openTab(storage);
    const typed = engine(tab.files);
    await tab.files.openFile("sheet", "A");
    typed.cell = "last words";
    let kept: string[] = [];
    storage.before = async () => void (storage.before = async () => void (kept = await storage.backend.keys("meta", "rescue:")));
    tab.page.dispatchEvent(new Event("beforeunload", { cancelable: true }));
    await settled();
    expect(kept).toHaveLength(1);
    expect((await onDisk("A")).content).toBe("last words");
    expect(await storage.backend.keys("meta", "rescue:")).toEqual([]);
  });

  it("keeps the work of two tabs that close together", async () => {
    const one = await openTab(storage);
    const first = engine(one.files);
    await one.files.openFile("sheet", "A");
    const two = await openTab(storage);
    const second = engine(two.files);
    await two.files.openFile("sheet", "A");
    first.cell = "from one";
    second.cell = "from two";
    await close(one);
    await close(two);
    for (let visit = 0; visit < 2; visit++) {
      const next = await openTab(storage);
      await next.files.openFile("sheet", "A");
      const held = await Promise.all((await storage.disk.list()).map((file) => storage.disk.read(file.id)));
      expect(held.sort()).toEqual(["from one", "from two"]);
      if (!visit) expect(next.said()).toContain("Copy of A");
    }
  });

  it("does not bring back an edit that the same page has since replaced", async () => {
    const tab = await openTab(storage);
    const typed = engine(tab.files);
    await tab.files.openFile("sheet", "A");
    // The browser puts the page aside twice, and each time shows it again.
    for (const text of ["first", "second"]) {
      typed.text = text;
      await onlyRescue(tab);
      expect(await storage.backend.keys("meta", "rescue:")).toHaveLength(1);
    }
    typed.text = "third";
    await tab.files.flush();
    expect(await storage.backend.keys("meta", "rescue:")).toEqual([]);
    const next = await openTab(storage);
    expect((await next.files.openFile("sheet", "A"))!.content).toBe("third");
    expect(await storage.disk.list()).toHaveLength(1);
  });

  it("goes on with its own file when another tab has put its last edits back", async () => {
    for (const id of ["A", "new"]) {
      const tab = await openTab(storage);
      const typed = engine(tab.files);
      const active = (await tab.files.openFile("sheet", id))!;
      const files = (await storage.disk.list()).length + (id === "new" ? 1 : 0);
      typed.text = "first";
      // Another tab starts, and then this page is shown again.
      await onlyRescue(tab);
      await storage.disk.recover();
      typed.text = "second";
      await tab.files.flush();
      expect(await storage.disk.read(active.id!)).toBe("second");
      expect(await storage.disk.list()).toHaveLength(files);
    }
  });

  it("leaves nothing behind after an ordinary save", async () => {
    const tab = await openTab(storage);
    const typed = engine(tab.files);
    await tab.files.openFile("sheet", "A");
    typed.text = "saved";
    tab.page.dispatchEvent(new Event("pagehide"));
    await settled();
    expect(await storage.backend.keys("meta", "rescue:")).toEqual([]);
  });
});

describe("one workbook in two tabs", () => {
  beforeEach(() => sheet("A"));

  it("shows the other tab's save when there is nothing unsaved here", async () => {
    const one = await openTab(storage);
    engine(one.files);
    await one.files.openFile("sheet", "A");
    const two = await openTab(storage);
    const typed = engine(two.files);
    await two.files.openFile("sheet", "A");
    typed.text = "from two";
    await two.files.flush();
    await settled(80);
    expect(one.files.slot("sheet").get()!.content).toBe("from two");
  });

  it("keeps both when both changed, and never writes over the other tab's save", async () => {
    await storage.disk.move("A", "Work");
    const one = await openTab(storage);
    const first = engine(one.files);
    await one.files.openFile("sheet", "A");
    const two = await openTab(storage);
    const second = engine(two.files);
    await two.files.openFile("sheet", "A");
    first.text = "from one";
    second.text = "from two";
    await two.files.flush();
    await settled(80);
    await one.files.flush();
    expect((await onDisk("A")).content).toBe("from two");
    const copy = (await storage.disk.list()).find((file) => file.id !== "A")!;
    expect(copy).toMatchObject({ name: "Copy of A", folder: "Work" });
    expect(await storage.disk.read(copy.id)).toBe("from one");
    expect(one.files.slot("sheet").get()).toMatchObject({ id: copy.id, name: "Copy of A" });
    // Later changes here go to the copy.
    first.text = "more from one";
    await one.files.flush();
    expect((await onDisk("A")).content).toBe("from two");
    expect(await storage.disk.read(copy.id)).toBe("more from one");
    expect(await storage.disk.list()).toHaveLength(2);
  });

  it("leaves no snapshot of a version that became a copy", async () => {
    const { files, page } = await openTab(storage);
    const typed = engine(files);
    await files.openFile("sheet", "A");
    await storage.disk.write("A", "theirs");
    typed.text = "mine";
    page.dispatchEvent(new Event("pagehide"));
    await settled();
    expect(await storage.backend.keys("meta", "rescue:")).toEqual([]);
    await storage.disk.recover();
    expect(await storage.disk.list()).toHaveLength(2);
  });

  it("says what the copy is called and can open the original", async () => {
    const { files, said, press, toastMessage } = await openTab(storage);
    const typed = engine(files);
    await files.openFile("sheet", "A");
    await storage.disk.write("A", "theirs");
    typed.text = "mine";
    await files.flush();
    expect(said()).toContain("“Copy of A”");
    expect(toastMessage.get()!.action).toBe("Open the original");
    press();
    await settled();
    expect(files.slot("sheet").get()).toMatchObject({ id: "A", content: "theirs" });
  });

  it("does not undo a name given in the other tab while there was unsaved work here", async () => {
    const { files } = await openTab(storage);
    const typed = engine(files);
    await files.openFile("sheet", "A");
    await storage.disk.rename("A", "Plan");
    typed.text = "mine";
    await files.flush();
    expect(await onDisk("A")).toEqual({ name: "Plan", content: "mine" });
    expect(files.slot("sheet").get()!.name).toBe("Plan");
    files.renameFile("sheet", "Ours");
    await settled();
    typed.text = "more";
    await files.flush();
    expect(await onDisk("A")).toEqual({ name: "Ours", content: "more" });
  });

  it("ends on the name typed last, when that is the first one again", async () => {
    const { files } = await openTab(storage);
    const a = (await files.openFile("sheet", "A"))!;
    files.keep("sheet", Object.assign(a, { content: "1", name: "AB" }));
    storage.before = async () => void Object.assign(a, { name: "A" });
    await files.flush();
    files.keep("sheet", Object.assign(a, { content: "2" }));
    await files.flush();
    expect(await onDisk("A")).toEqual({ name: "A", content: "2" });
  });

  it("makes no copy of its own work when a save landed but was reported as failed", async () => {
    const { files } = await openTab(storage);
    const typed = engine(files);
    await files.openFile("sheet", "A");
    const { write } = storage.backend;
    storage.backend.write = async (...given) => {
      await write(...given);
      storage.backend.write = write;
      throw new Error("The connection was lost");
    };
    typed.text = "one";
    expect(await files.flush()).toBe(false);
    typed.text = "two";
    expect(await files.flush()).toBe(true);
    expect((await onDisk("A")).content).toBe("two");
    expect(await storage.disk.list()).toHaveLength(1);
  });

  it("does not replace a workbook while a cell is being typed in", async () => {
    const one = await openTab(storage);
    const typed = engine(one.files);
    const active = await one.files.openFile("sheet", "A");
    typed.cell = "half a wo";
    const two = await openTab(storage);
    const other = engine(two.files);
    await two.files.openFile("sheet", "A");
    other.text = "from two";
    await two.files.flush();
    await settled(80);
    expect(one.files.slot("sheet").get()).toBe(active);
  });

  it("keeps unsaved work when the file was deleted in the other tab", async () => {
    const { files } = await openTab(storage);
    const typed = engine(files);
    await files.openFile("sheet", "A");
    await storage.disk.remove("A");
    typed.text = "still here";
    expect(await files.flush()).toBe(true);
    const [file] = await storage.disk.list();
    expect(file!.name).toBe("A");
    expect(await storage.disk.read(file!.id)).toBe("still here");
  });
});

describe("a file of another kind under the id that was asked for", () => {
  const before = { name: "Ash", bytes: new Uint8Array([1, 2, 3]) };
  let meta: Awaited<ReturnType<typeof sheet>>;
  beforeEach(async () => void (meta = await sheet("A", before)));
  const untouched = async () => {
    expect(await storage.disk.get("A")).toEqual(meta);
    expect(await storage.disk.read("A")).toEqual(before);
    expect(await storage.disk.versions("A")).toEqual([]);
  };

  it("is not opened, and what is written goes to a file of its own", async () => {
    const { files, said, toastMessage } = await openTab(storage);
    const active = (await files.openFile("latex", "A"))!;
    expect(active).toMatchObject({ id: null, content: null });
    expect(said()).toContain("“A”");
    expect(toastMessage.get()!.action).toBe("Open it there");
    files.keep("latex", Object.assign(active, { content: { source: "typed" } }));
    expect(await files.flush()).toBe(true);
    await untouched();
    expect((await storage.disk.list({ kind: "latex" })).map((file) => file.id)).toEqual([active.id]);
    // It is not taken for the file worked on last.
    expect((await files.openFile("latex"))!.id).toBe(active.id);
  });

  it("leaves the open file where it is", async () => {
    await storage.disk.create("latex", { id: "L", name: "Paper", content: { source: "mine" } });
    const { files } = await openTab(storage);
    const open = await files.openFile("latex", "L");
    expect(await files.openFile("latex", "A")).toBe(open);
    expect(files.slot("latex").get()).toBe(open);
    // A file of the right kind is saved as ever.
    files.keep("latex", Object.assign(open!, { content: { source: "more" } }));
    await files.flush();
    expect((await onDisk("L")).content).toEqual({ source: "more" });
    await untouched();
  });

  it("does not take a draft that was noted for it", async () => {
    const { files } = await openTab(storage);
    localStorage.setItem("totumforge:draft:latex", JSON.stringify({ id: "A", name: "A", content: { source: "draft" }, at: Date.now() + 1000 }));
    expect((await files.openFile("latex", "A"))!.content).toBeNull();
    await files.flush();
    await untouched();
  });

  it("is not written over when it took the place of the open one, also by a save under way", async () => {
    for (const late of [false, true]) {
      storage = makeStorage();
      await storage.disk.create("latex", { id: "A", name: "Paper", content: { source: "mine" } });
      const { files, said } = await openTab(storage);
      const open = (await files.openFile("latex", "A"))!;
      // A backup brings another kind of file under the same id.
      const replace = async () => {
        await storage.disk.remove("A");
        meta = await sheet("A", before);
      };
      if (late) storage.before = replace;
      else await replace();
      files.keep("latex", Object.assign(open, { content: { source: "unsaved" } }));
      expect(await files.flush()).toBe(true);
      await untouched();
      const [own] = await storage.disk.list({ kind: "latex" });
      expect(own!.id).toBe(open.id);
      expect(await storage.disk.read(own!.id)).toEqual({ source: "unsaved" });
      expect(said()).toContain(`“${own!.name}”`);
    }
  });

  it("is not shown when another tab says that it changed", async () => {
    storage = makeStorage();
    await storage.disk.create("latex", { id: "A", name: "Paper", content: { source: "mine" } });
    const one = await openTab(storage);
    const open = await one.files.openFile("latex", "A");
    await storage.disk.remove("A");
    await sheet("A", before);
    const two = await openTab(storage);
    two.files.changed("A");
    await two.files.openFile("sheet", "A");
    two.files.changed("A");
    await settled(80);
    expect(one.files.slot("latex").get()).toBe(open);
  });
});
