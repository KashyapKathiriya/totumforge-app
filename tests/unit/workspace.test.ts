import { describe, expect, it } from "vitest";
import { memoryBackend } from "@/engine/workspace/backends";
import { ChangedElsewhere } from "@/engine/workspace/contract";
import { KINDS } from "@/engine/workspace/kinds";
import { findIn } from "@/visual/views/doc-find";
import { FILE_TOOLS } from "@/visual/workspace/fileTools";
import { readExported } from "@/engine/workspace/exported";
import { createWorkspace, MOST_VERSIONS, VERSION_EVERY } from "@/engine/workspace/store";

function setup() {
  let time = 1_000_000;
  let next = 0;
  const workspace = createWorkspace(memoryBackend(), { now: () => time, newId: () => `f${++next}` });
  return { workspace, wait: (ms = 1000) => (time += ms) };
}

describe("workspace files", () => {
  it("creates, names and lists files, newest first", async () => {
    const { workspace, wait } = setup();
    await workspace.create("sheet", { name: "Budget", content: { rows: 1 } });
    wait();
    await workspace.create("flowchart", { content: {} });
    expect((await workspace.list()).map((f) => f.name)).toEqual(["Untitled flowchart", "Budget"]);
    await expect(workspace.create("nonsense")).rejects.toThrow("not known");
  });

  it("moves between folders, the trash and back", async () => {
    const { workspace } = setup();
    const { id } = await workspace.create("deck", { content: {} });
    await workspace.move(id, "Launch");
    expect(await workspace.folders()).toEqual(["Launch"]);
    await workspace.trash(id);
    expect(await workspace.list()).toHaveLength(0);
    expect(await workspace.list({ trashed: true })).toHaveLength(1);
    await workspace.restore(id);
    await workspace.removeFolder("Launch");
    expect((await workspace.get(id))!.folder).toBe("");
    await workspace.trash(id);
    await workspace.emptyTrash();
    expect(await workspace.read(id)).toBeUndefined();
  });

  it("keeps a version now and then, a limited number, and can put one back", async () => {
    const { workspace, wait } = setup();
    const { id } = await workspace.create("markdown", { content: "one" });
    await workspace.write(id, "two");
    wait();
    await workspace.write(id, "three");
    expect(await workspace.versions(id)).toHaveLength(1);
    for (let i = 0; i < MOST_VERSIONS + 5; i++) {
      wait(VERSION_EVERY);
      await workspace.write(id, `n${i}`);
    }
    const kept = await workspace.versions(id);
    expect(kept).toHaveLength(MOST_VERSIONS);
    wait();
    await workspace.restoreVersion(id, kept.at(-1)!.at);
    expect(await workspace.read(id)).toBe("n4");
  });

  it("refuses a write made from content that has changed since, and only then", async () => {
    const { workspace } = setup();
    const { id, revision } = await workspace.create("sheet", { content: "one" });
    const two = await workspace.write(id, "two", { over: revision });
    await expect(workspace.write(id, "stale", { over: revision })).rejects.toBeInstanceOf(ChangedElsewhere);
    expect(await workspace.read(id)).toBe("two");
    // A new name or place is not new content.
    await workspace.rename(id, "Renamed");
    await workspace.move(id, "Launch");
    await workspace.write(id, "three", { over: two.revision });
    // Without saying what it was made from, a write goes through as it always has.
    await workspace.write(id, "four");
    const at = (await workspace.versions(id))[0]!.at;
    const { revision: before } = (await workspace.get(id))!;
    await workspace.restoreVersion(id, at);
    await expect(workspace.write(id, "stale", { over: before })).rejects.toBeInstanceOf(ChangedElsewhere);
    await workspace.remove(id);
    await expect(workspace.write(id, "gone", { over: before })).rejects.toBeInstanceOf(ChangedElsewhere);
  });

  it("checks at the moment of writing, when two tabs write from the same copy", async () => {
    const backend = memoryBackend();
    const [one, two] = [createWorkspace(backend), createWorkspace(backend)];
    const { id, revision } = await one.create("sheet", { content: "start" });
    const results = await Promise.allSettled([one.write(id, "one", { over: revision }), two.write(id, "two", { over: revision })]);
    expect(results.map((result) => result.status).sort()).toEqual(["fulfilled", "rejected"]);
    expect(await one.read(id)).toBe(results[0].status === "fulfilled" ? "one" : "two");
  });

  it("accepts a file saved before revisions were kept", async () => {
    const backend = memoryBackend();
    const workspace = createWorkspace(backend);
    const { id } = await workspace.create("sheet", { content: "old" });
    const old = await workspace.get(id);
    delete old!.revision;
    await backend.write([{ table: "files", key: id, value: old }]);
    await workspace.write(id, "new", { over: undefined });
    await expect(workspace.write(id, "stale", { over: undefined })).rejects.toBeInstanceOf(ChangedElsewhere);
  });

  it("puts back what was rescued as the page closed, and only once", async () => {
    const { workspace } = setup();
    const { id, revision } = await workspace.create("sheet", { name: "Budget", content: "old" });
    await workspace.rescue({ snapshot: "s0", id, kind: "sheet", name: "Budget", content: "last words", over: [revision] });
    expect(await workspace.read(id)).toBe("old");
    await workspace.recover();
    expect(await workspace.read(id)).toBe("last words");
    const { revision: after } = (await workspace.get(id))!;
    await workspace.recover();
    expect((await workspace.get(id))!.revision).toBe(after);
    expect(await workspace.list()).toHaveLength(1);
  });

  it("keeps both when the file changed after the rescue, and makes the file when it was never created", async () => {
    const { workspace } = setup();
    const { id, revision } = await workspace.create("sheet", { name: "Budget", content: "old" });
    await workspace.rescue({ snapshot: "s1", id, kind: "sheet", name: "Budget", content: "mine", over: [revision] });
    await workspace.write(id, "theirs");
    await workspace.rescue({ snapshot: "s2", id: "never", kind: "sheet", name: "New", content: "first", over: [] });
    await workspace.recover();
    expect(await workspace.read(id)).toBe("theirs");
    expect(await workspace.read("never")).toBe("first");
    const copy = (await workspace.list()).find((file) => file.name === "Copy of Budget")!;
    expect(await workspace.read(copy.id)).toBe("mine");
  });

  it("makes no copy when the normal save landed after all", async () => {
    const { workspace } = setup();
    const { id, revision } = await workspace.create("sheet", { content: { bytes: new Uint8Array([1]) } });
    await workspace.rescue({ snapshot: "s3", id, kind: "sheet", content: { bytes: new Uint8Array([2]) }, over: [revision] });
    await workspace.write(id, { bytes: new Uint8Array([2]) }, { over: revision });
    await workspace.recover();
    expect(await workspace.list()).toHaveLength(1);
  });

  it("finds words inside files", async () => {
    const { workspace } = setup();
    await workspace.create("kanban", { name: "Sprint", content: { columns: [{ cards: [{ title: "Ship the Editor" }] }] } });
    expect((await workspace.search("editor ship")).map((f) => f.name)).toEqual(["Sprint"]);
    expect(await workspace.search("absent")).toEqual([]);
  });

  it("brings an old save in once, even if the file is later deleted", async () => {
    const { workspace } = setup();
    const bring = () => workspace.once("sheet", async () => (await workspace.adopt("sheet", { id: "legacy-sheet", content: 1 }), true));
    expect(await bring()).toBe(true);
    await workspace.remove("legacy-sheet");
    expect(await bring()).toBe(false);
    expect(await workspace.list()).toEqual([]);
  });

  it("backs up and restores content, bytes included", async () => {
    const { workspace } = setup();
    const { id } = await workspace.create("sheet", { name: "B", content: { name: "B", bytes: new Uint8Array([0, 1, 250]) } });
    const file = JSON.parse(JSON.stringify(await workspace.exportAll()));
    const other = setup().workspace;
    expect(readExported(file)).toBeTruthy();
    await other.importAll(readExported(file)!);
    expect(await other.read(id)).toEqual({ name: "B", bytes: new Uint8Array([0, 1, 250]) });
    expect(readExported({ files: [{ id: 1 }], folders: [] })).toBeNull();
  });
});

it("lists the screen of every kind for the page", () => {
  expect(FILE_TOOLS).toEqual(Object.fromEntries(Object.entries(KINDS).map(([kind, { tool }]) => [tool, kind])));
});

describe("finding words in a document", () => {
  const blocks = [
    { at: 1, text: "Walnut and walnut" },
    { at: 20, text: "a\ufffcWALNUT (1.5)" },
  ];
  it("gives the editor's positions, past a picture in the line", () => {
    expect(findIn(blocks, "walnut")).toEqual([
      { from: 1, to: 7 },
      { from: 12, to: 18 },
      { from: 22, to: 28 },
    ]);
    expect(findIn(blocks, "walnut", true)).toEqual([{ from: 12, to: 18 }]);
  });
  it("takes what is typed as plain words, not as a pattern", () => {
    expect(findIn(blocks, "(1.5)")).toEqual([{ from: 29, to: 34 }]);
    expect(findIn(blocks, ".*")).toEqual([]);
    expect(findIn(blocks, "")).toEqual([]);
  });
});
