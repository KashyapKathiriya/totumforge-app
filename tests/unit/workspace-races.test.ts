import { describe, expect, it } from "vitest";
import { ChangedElsewhere, type Rescue } from "@/engine/workspace/contract";
import { createWorkspace } from "@/engine/workspace/store";
import { makeStorage } from "./tabs";

/** Two tabs on one storage. `storage.before` runs in the gap between what tab `a` reads and what it writes. */
async function setup() {
  const storage = makeStorage();
  const a = createWorkspace(storage.backend);
  const b = storage.disk;
  const { id, revision } = await b.create("sheet", { name: "Budget", content: "base" });
  const rescue = (content: string, more: Partial<Rescue> = {}): Rescue => ({ snapshot: `s-${content}`, id, kind: "sheet", name: "Budget", was: "Budget", content, over: [revision], ...more });
  const contents = async () => (await Promise.all((await b.list()).map((file) => b.read(file.id)))).sort();
  const left = () => storage.backend.keys("meta", "rescue:");
  return { storage, a, b, id, revision, rescue, contents, left };
}

describe("a change to a file's details in one tab and a save in another", () => {
  it("never makes newer content look older, whichever detail it is", async () => {
    for (const change of ["star", "rename", "move", "trash", "restore", "removeFolder"] as const) {
      const { storage, a, b, id, revision } = await setup();
      if (change === "removeFolder") await b.move(id, "Old");
      if (change === "restore") await b.trash(id);
      storage.before = () => b.write(id, "beta", { over: revision });
      if (change === "star") await a.star(id, true);
      if (change === "rename") await a.rename(id, "Plan");
      if (change === "move") {
        // The first write is the folder's.
        const save = storage.before;
        storage.before = async () => void (storage.before = save);
        await a.move(id, "Work");
      }
      if (change === "trash") await a.trash(id);
      if (change === "restore") await a.restore(id);
      if (change === "removeFolder") await a.removeFolder("Old");
      await expect(a.write(id, "stale", { over: revision }), change).rejects.toBeInstanceOf(ChangedElsewhere);
      expect(await b.read(id), change).toBe("beta");
      const file = (await b.get(id))!;
      const done = { star: file.starred, rename: file.name === "Plan", move: file.folder === "Work", trash: Boolean(file.trashed), restore: !file.trashed, removeFolder: file.folder === "" };
      expect(done[change], change).toBe(true);
    }
  });

  it("is not undone by the save, guarded or not", async () => {
    for (const guarded of [true, false]) {
      const { storage, a, b, id, revision } = await setup();
      storage.before = async () => {
        await b.star(id, true);
        await b.rename(id, "Plan");
        await b.move(id, "Work");
        await b.trash(id);
      };
      await a.write(id, "alpha", { name: "Budget", was: "Budget", ...(guarded ? { over: revision } : {}) });
      expect(await b.get(id)).toMatchObject({ starred: true, name: "Plan", folder: "Work", trashed: expect.any(Number) });
      expect(await b.read(id)).toBe("alpha");
    }
  });

  it("keeps both of two details that change at once", async () => {
    const { storage, a, b, id } = await setup();
    storage.before = () => b.rename(id, "Plan");
    await a.star(id, true);
    expect(await b.get(id)).toMatchObject({ starred: true, name: "Plan" });
    storage.before = () => b.addFolder("Theirs");
    await a.addFolder("Mine");
    expect(await b.folders()).toEqual(["Mine", "Theirs"]);
  });

  it("does not put back older content for a version that was asked for, or lose what it replaces", async () => {
    const { storage, a, b, id, revision } = await setup();
    await b.write(id, "two", { over: revision });
    const [{ at }] = (await b.versions(id)) as unknown as [{ at: number }];
    await new Promise((resolve) => setTimeout(resolve, 2));
    storage.before = () => b.write(id, "three");
    await a.restoreVersion(id, at);
    expect(await b.read(id)).toBe("base");
    const kept = await Promise.all((await b.versions(id)).map((version) => storage.backend.get("versions", `${id}:${String(version.at).padStart(15, "0")}`)));
    expect(kept).toContain("three");
  });

  it("does not delete a file that was just taken out of the trash", async () => {
    const { storage, a, b, id } = await setup();
    await b.trash(id);
    storage.before = () => b.restore(id);
    await a.emptyTrash();
    expect(await b.read(id)).toBe("base");
  });

  it("does not bring a deleted file back", async () => {
    const { storage, a, b, id, revision } = await setup();
    storage.before = () => b.remove(id);
    await expect(a.write(id, "alpha", { over: revision })).rejects.toBeInstanceOf(ChangedElsewhere);
    expect(await b.list()).toEqual([]);
  });
});

describe("what closing pages leave behind", () => {
  it("keeps the work of two tabs, in either order, and makes no more copies at later visits", async () => {
    for (const order of [["alpha", "beta"], ["beta", "alpha"]]) {
      const { a, b, rescue, contents, left } = await setup();
      for (const content of order) await a.rescue(rescue(content));
      expect((await a.recover()).copies).toEqual(["Copy of Budget"]);
      expect(await contents()).toEqual(["alpha", "beta"]);
      await b.recover();
      await a.recover();
      expect(await contents()).toEqual(["alpha", "beta"]);
      expect(await left()).toEqual([]);
    }
  });

  it("is removed by a save only when that save holds it", async () => {
    const { storage, a, b, id, revision, rescue, contents } = await setup();
    await a.rescue(rescue("alpha"));
    storage.before = () => b.rescue(rescue("beta"));
    await a.write(id, "alpha", { over: revision, rescued: ["s-alpha"] });
    await b.recover();
    expect(await contents()).toEqual(["alpha", "beta"]);
  });

  it("holds only the newest of one tab's snapshots", async () => {
    const { a, rescue, contents } = await setup();
    await a.rescue(rescue("first"));
    await a.rescue(rescue("second", { replaces: ["s-first"] }));
    await a.recover();
    expect(await contents()).toEqual(["second"]);
  });

  it("is put back once when two tabs start at the same time", async () => {
    const { storage, a, b, rescue, contents } = await setup();
    await b.rescue(rescue("alpha"));
    await b.rescue(rescue("beta"));
    storage.before = () => b.recover();
    await Promise.all([a.recover(), createWorkspace(storage.backend).recover()]);
    expect(await contents()).toEqual(["alpha", "beta"]);
  });

  it("does not replace a save that lands during recovery", async () => {
    const { storage, a, b, id, revision, rescue, contents } = await setup();
    await b.rescue(rescue("alpha"));
    storage.before = () => b.write(id, "beta", { over: revision });
    await a.recover();
    expect(await contents()).toEqual(["alpha", "beta"]);
  });

  it("does not undo a name given since, and keeps one given in the tab that closed", async () => {
    const { a, b, id, rescue } = await setup();
    await b.rescue(rescue("alpha"));
    await b.rename(id, "Plan");
    await a.recover();
    expect(await b.get(id)).toMatchObject({ name: "Plan" });
    const { revision } = (await b.get(id))!;
    await b.rescue(rescue("beta", { name: "Mine", was: "Plan", over: [revision] }));
    await a.recover();
    expect(await b.get(id)).toMatchObject({ name: "Mine" });
  });

  it("is still put back when another one cannot be", async () => {
    const { a, b, id, rescue, left } = await setup();
    await b.rescue({ ...rescue("broken"), snapshot: "0", id: "other", kind: "nonsense", over: [], at: 1 });
    await b.rescue(rescue("alpha", { at: 2 }));
    expect((await a.recover()).failed).toBe(1);
    expect(await b.read(id)).toBe("alpha");
    expect(await left()).toEqual(["rescue:0"]);
  });
});

describe("a file made under an id that was planned", () => {
  const made = (content: string): Rescue => ({ snapshot: "s", id: "new-id", kind: "sheet", name: "New", content, over: [] });

  it("is not replaced by a recovery", async () => {
    const { storage, a, b, contents } = await setup();
    await a.rescue(made("rescued"));
    storage.before = () => b.create("sheet", { id: "new-id", name: "New", content: "created" });
    await a.recover();
    await b.recover();
    expect(await contents()).toEqual(["base", "created", "rescued"]);
    expect(await b.read("new-id")).toBe("created");
  });

  it("does not replace what a recovery made", async () => {
    const { storage, a, b } = await setup();
    await b.rescue(made("rescued"));
    storage.before = () => b.recover();
    await expect(a.create("sheet", { id: "new-id", name: "New", content: "created" })).rejects.toBeInstanceOf(ChangedElsewhere);
    expect(await b.read("new-id")).toBe("rescued");
    // It can be told that this is the same work, further on.
    await a.write("new-id", "created", { over: [undefined, "s"] });
    expect(await b.read("new-id")).toBe("created");
  });

  it("is made once when both hold the same", async () => {
    const { storage, a, b, contents } = await setup();
    await a.rescue(made("same"));
    storage.before = () => b.create("sheet", { id: "new-id", name: "New", content: "same" });
    await a.recover();
    expect(await contents()).toEqual(["base", "same"]);
  });

  it("tells a file from an older version of the app, which has no revision, from a missing one", async () => {
    const { storage, a, b, id, rescue } = await setup();
    const old = { ...(await b.get(id))!, revision: undefined };
    await storage.backend.write([{ table: "files", key: id, value: old }]);
    await b.rescue(rescue("alpha", { over: [undefined] }));
    await a.recover();
    expect(await b.read(id)).toBe("alpha");
    expect(await b.list()).toHaveLength(1);
  });
});

describe("a file replaced by one of another kind", () => {
  it("is not written by an editor of the first kind, in either order", async () => {
    for (const late of [false, true]) {
      const { storage, a, b, id } = await setup();
      const paper = { id, name: "Paper", content: "paper" };
      const replace = async () => {
        await b.remove(id);
        await b.create("latex", paper);
      };
      if (late) storage.before = replace;
      else await replace();
      const before = await b.get(id);
      await expect(a.write(id, "cells", { kind: "sheet" })).rejects.toBeInstanceOf(ChangedElsewhere);
      expect(await b.get(id)).toEqual(late ? expect.objectContaining({ kind: "latex", name: "Paper" }) : before);
      expect(await b.read(id)).toBe("paper");
      expect(await b.versions(id)).toEqual([]);
      await a.write(id, "more", { kind: "latex" });
      expect(await b.read(id)).toBe("more");
    }
  });

  it("does not take what was rescued for the first kind, whatever its revision or content", async () => {
    for (const content of ["cells", "paper"]) {
      const { a, b, id, rescue } = await setup();
      await b.remove(id);
      const { revision } = await b.create("latex", { id, name: "Paper", content: "paper" });
      await b.rescue(rescue(content, { over: [revision] }));
      await a.recover();
      expect(await b.get(id)).toMatchObject({ kind: "latex", revision });
      expect(await b.read(id)).toBe("paper");
      const [own] = await b.list({ kind: "sheet" });
      expect(await b.read(own!.id)).toBe(content);
    }
  });
});
