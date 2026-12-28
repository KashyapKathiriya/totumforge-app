import { alpha, inputSize } from "@/engine/tools/background-remover/mask";
import { spans } from "@/engine/tools/image-upscaler/tiles";
import { toSrt } from "@/engine/tools/speech-to-text/srt";
import { cropBox, padJpeg } from "@/engine/tools/form-photo/fit";
import { readdirSync, readFileSync } from "node:fs";
import { unzipSync, strFromU8 } from "fflate";
import { describe, expect, test, vi } from "vitest";
import { getTool } from "@/bridge";
import { describeBackup, readBackup, screenData, SCREEN_DATA, writeBackup } from "@/visual/lib/backup";
import { DEFAULT_HOME, LAYOUTS } from "@/visual/lib/layout";
import { cleanLibrary, DEFAULT_LIBRARY, presetOptions } from "@/visual/lib/library";
import { applyPattern, uniqueNames } from "@/visual/lib/names";
import { DEFAULT_PREFS } from "@/visual/lib/prefs";
import { createGate } from "@/visual/lib/queue";
import { pageOf, viewRows } from "@/visual/lib/table";
import { cleanWorkspaces, MAX_WORKSPACES, sameLayout, withWorkspace } from "@/visual/lib/workspaces";
import { zipFiles } from "@/visual/lib/zip";

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("job queue", () => {
  const signal = () => new AbortController().signal;
  test("limits all jobs together and one kind on its own", async () => {
    const gate = createGate(() => 2);
    const started: string[] = [];
    const releases: (() => void)[] = [];
    for (const [key, max] of [
      ["a", 1],
      ["a", 1],
      ["b", 3],
      ["b", 3],
    ] as const)
      void gate.enter(key, max, signal()).then((release) => {
        started.push(key);
        releases.push(release!);
      });
    await tick();
    expect(started).toEqual(["a", "b"]);
    releases[0]();
    releases[0]();
    await tick();
    expect(started).toEqual(["a", "b", "a"]);
    releases[1]();
    await tick();
    expect(started).toEqual(["a", "b", "a", "b"]);
  });
  test("a pause holds new jobs until it ends", async () => {
    const gate = createGate(() => 1);
    gate.paused.set(true);
    let started = false;
    void gate.enter("a", 1, signal()).then(() => (started = true));
    await tick();
    expect(started).toBe(false);
    gate.paused.set(false);
    await tick();
    expect(started).toBe(true);
  });
  test("a stopped job leaves the queue and takes no turn", async () => {
    const gate = createGate(() => 1);
    const first = await gate.enter("a", 1, signal());
    const controller = new AbortController();
    const second = gate.enter("a", 1, controller.signal);
    const third = gate.enter("a", 1, signal());
    controller.abort();
    expect(await second).toBeNull();
    first!();
    expect(await third).toBeTypeOf("function");
    expect(await gate.enter("a", 1, controller.signal)).toBeNull();
  });
});

describe("batch results", () => {
  const parts = { from: "holiday.photo.png", result: "holiday.photo.webp", n: 3, width: 800, height: 600 };
  test("a pattern fills in the details and keeps the ending", () => {
    expect(applyPattern("{name}-{width}.{ext}", parts)).toBe("holiday.photo-800.webp");
    expect(applyPattern("trip {n}", parts)).toBe("trip 3.webp");
    expect(applyPattern("a/b:{height}", parts)).toBe("a-b-600.webp");
    expect(applyPattern("  ", parts)).toBe(parts.result);
    expect(applyPattern("{width}", { ...parts, width: undefined })).toBe(parts.result);
  });
  test("names never repeat", () => {
    expect(uniqueNames(["a.png", "A.png", "a.png", "b", "b", ".env"])).toEqual(["a.png", "A-2.png", "a-3.png", "b", "b-2", ".env"]);
  });
  test("the ZIP holds every file unchanged", async () => {
    const zip = await zipFiles([
      { name: "a.txt", blob: new Blob(["one"]) },
      { name: "b.txt", blob: new Blob(["two"]) },
    ]);
    const files = unzipSync(new Uint8Array(await zip.arrayBuffer()));
    expect(Object.fromEntries(Object.entries(files).map(([name, data]) => [name, strFromU8(data)]))).toEqual({ "a.txt": "one", "b.txt": "two" });
  });
});

describe("workspaces", () => {
  const tools = LAYOUTS.tools.make(["json-formatter"]);
  test("bad entries are dropped and layouts cleaned", () => {
    const list = cleanWorkspaces([{ name: " Work ", home: tools }, { name: "Work", home: tools }, { name: "x" }, null, { name: "  ", home: [] }]);
    expect(list).toEqual([{ name: "Work", home: tools }]);
    expect(cleanWorkspaces("nonsense")).toEqual([]);
  });
  test("saving under a used name replaces it, and the list is capped", () => {
    const one = withWorkspace([], { name: "Work", home: tools });
    expect(withWorkspace(one, { name: "Work", home: DEFAULT_HOME })).toEqual([{ name: "Work", home: DEFAULT_HOME }]);
    const full = Array.from({ length: MAX_WORKSPACES }, (_, i) => ({ name: `${i}`, home: tools }));
    expect(withWorkspace(full, { name: "more", home: tools })).toBe(full);
    expect(sameLayout(tools, structuredClone(tools))).toBe(true);
    expect(sameLayout(tools, DEFAULT_HOME)).toBe(false);
  });
});

const protect = getTool("pdf-protect")!;
const secretIds = protect.options.filter((option) => option.type === "text" && option.secret).map((option) => option.id);

describe("export and import", () => {
  const secretive = {
    ...DEFAULT_LIBRARY,
    presets: { "pdf-protect": [{ name: "mine", options: Object.fromEntries(secretIds.map((id) => [id, "hunter2"])) }] },
  };
  test("secrets are never kept in presets or exports", () => {
    expect(secretIds.length).toBeGreaterThan(0);
    expect(Object.keys(presetOptions(protect, { [secretIds[0]]: "hunter2" }))).not.toContain(secretIds[0]);
    expect(JSON.stringify(cleanLibrary(secretive))).not.toContain("hunter2");
    const text = writeBackup({
      library: secretive,
      pipelines: [{ id: "1", name: "p", steps: [{ slug: "pdf-protect", options: { [secretIds[0]]: "hunter2" } }] }],
      history: { enabled: true, entries: [{ id: "1", at: 1, slug: "pdf-protect", options: { [secretIds[0]]: "hunter2" }, inputs: [] }] },
    });
    expect(text).not.toContain("hunter2");
  });
  test("what is written reads back the same", () => {
    const backup = {
      prefs: { ...DEFAULT_PREFS, look: "silk" as const, size: 112 },
      library: DEFAULT_LIBRARY,
      workspaces: [{ name: "Work", home: DEFAULT_HOME }],
      pipelines: [{ id: "1", name: "p", steps: [{ slug: "url-encoder", options: {} }] }],
      history: { enabled: false, entries: [] },
      data: { "totumforge.markdown": "# Hello", "totumforge.notes": { list: [{ id: "1", title: "t", text: "x" }], open: "1" } },
    };
    const back = readBackup(writeBackup(backup));
    expect(back.prefs).toEqual(backup.prefs);
    expect(back.library).toEqual(backup.library);
    expect(back.workspaces).toEqual(backup.workspaces);
    expect(back.pipelines?.[0].name).toBe("p");
    expect(back.history).toEqual(backup.history);
    expect(back.data).toEqual(backup.data);
    expect(describeBackup(back)).toContain("1 workspace");
  });
  test("a damaged or foreign file is refused as a whole", () => {
    const file = (more: object) => JSON.stringify({ app: "totumforge", version: 1, ...more });
    expect(() => readBackup("{")).toThrow("not JSON");
    expect(() => readBackup("[]")).toThrow("not TotumForge");
    expect(() => readBackup(JSON.stringify({ app: "totumforge", version: 2 }))).toThrow("another version");
    expect(() => readBackup(file({}))).toThrow("nothing");
    expect(() => readBackup(file({ pipelines: {} }))).toThrow("pipelines");
    expect(() => readBackup(file({ prefs: {}, data: { "totumforge.notes": { list: [{ id: 1 }] } } }))).toThrow("notes");
  });
  test("unknown keys are never carried", () => {
    const back = readBackup(
      JSON.stringify({ app: "totumforge", version: 1, data: { "totumforge:download:ocr": "yes", "totumforge.markdown": "a" } }),
    );
    expect(back.data).toEqual({ "totumforge.markdown": "a" });
  });
  test("only readable, well-formed screen data is exported", () => {
    const stored: Record<string, string> = { "totumforge.markdown": '"hi"', "totumforge.notes": "{broken", "totumforge.cities": "[1]" };
    expect(screenData({ getItem: (key) => stored[key] ?? null })).toEqual({ "totumforge.markdown": "hi" });
  });
  test("every screen that saves something is part of the export", () => {
    const folder = "src/visual/views";
    const keys = readdirSync(folder, { recursive: true, encoding: "utf8" })
      .filter((name) => /\.tsx?$/.test(name))
      .flatMap((name) => [...readFileSync(`${folder}/${name}`, "utf8").matchAll(/savedStore(?:<[^(]*>)?\(\s*"([^"]+)"/g)].map((match) => match[1]));
    expect(keys.filter((key) => !(key in SCREEN_DATA))).toEqual([]);
  });
});

describe("long tables", () => {
  const rows = [
    ["b", "10"],
    ["a", "9"],
    ["C", ""],
  ];
  test("sorts numbers as numbers and keeps empty cells last", () => {
    expect(viewRows(rows, "", { column: 1, down: false }).map((row) => row[1])).toEqual(["9", "10", ""]);
    expect(viewRows(rows, "", { column: 1, down: true }).map((row) => row[1])).toEqual(["10", "9", ""]);
    expect(viewRows(rows, "", { column: 0, down: false }).map((row) => row[0])).toEqual(["a", "b", "C"]);
    expect(viewRows(rows, " c ", null)).toEqual([["C", ""]]);
    expect(viewRows(rows, "", null)).toBe(rows);
  });
  test("pages stay in range", () => {
    const many = Array.from({ length: 250 }, (_, i) => i);
    expect(pageOf(many, 9)).toMatchObject({ at: 2, pages: 3, first: 200 });
    expect(pageOf(many, 1).shown[0]).toBe(100);
    expect(pageOf([], -1)).toMatchObject({ at: 0, pages: 1, shown: [] });
  });
});

describe("batches", () => {
  test("a hundred files pause, stop and finish on a second run", async () => {
    vi.resetModules();
    vi.stubGlobal("navigator", { hardwareConcurrency: 8 });
    let running = 0;
    let most = 0;
    vi.doMock("@/bridge", async (original) => ({
      ...(await original<typeof import("@/bridge")>()),
      run: async () => {
        most = Math.max(most, ++running);
        await tick();
        running--;
        return { output: { kind: "text", value: "", format: "plain", facts: [] }, milliseconds: 1 };
      },
    }));
    const { startBatch, stopBatch, busyBatches } = await import("@/visual/lib/batch");
    const { changeSession, getSession, allSessions, toEntries } = await import("@/visual/lib/sessions");
    const { queue } = await import("@/visual/lib/queue");
    const slug = "image-converter";
    changeSession(slug, { files: toEntries(Array.from({ length: 100 }, (_, i) => ({ name: `${i}.png`, blob: new Blob() }))) });
    const ids = () =>
      getSession(slug)
        .files.filter((file) => file.status !== "done")
        .map((file) => file.id);
    const done = () => 100 - ids().length;

    const first = startBatch(slug, ids());
    queue.paused.set(true);
    for (let i = 0; i < 5; i++) await tick();
    expect(busyBatches(allSessions())).toEqual([{ slug, done: done(), total: 100 }]);
    stopBatch(slug);
    await first;
    expect(queue.paused.get()).toBe(false);
    expect(busyBatches(allSessions())).toEqual([]);
    const kept = done();
    expect(kept).toBeLessThan(100);

    await startBatch(slug, ids());
    expect(done()).toBe(100);
    expect(most).toBeLessThanOrEqual(3);
    vi.doUnmock("@/bridge");
    vi.unstubAllGlobals();
  });
});

describe("form photo", () => {
  test("keeps the wanted shape inside the picture", () => {
    expect(cropBox(1000, 500, 1, 1, 0, 0)).toEqual({ x: 250, y: 0, w: 500, h: 500 });
    expect(cropBox(500, 1000, 1, 2, -50, 50)).toEqual({ x: 0, y: 750, w: 250, h: 250 });
  });
  test("pads a JPEG to a least size and keeps its ends", () => {
    for (const least of [6, 5000, 140_000]) {
      const out = padJpeg(new Uint8Array([0xff, 0xd8, 0xff, 0xd9]), least);
      expect(out.length).toBeGreaterThanOrEqual(least);
      expect(out.length).toBeLessThan(least + 4);
      expect([...out.slice(0, 2), ...out.slice(-2)]).toEqual([0xff, 0xd8, 0xff, 0xd9]);
    }
  });
});

describe("tools that run a model", () => {
  test("cuts a long side into overlapping pieces that reach the end", () => {
    expect(spans(100, 128, 16)).toEqual([[0, 100]]);
    expect(spans(300, 128, 16)).toEqual([
      [0, 128],
      [112, 240],
      [172, 300],
    ]);
  });
  test("reads pictures at a size the model takes", () => {
    expect(inputSize(1800, 1200)).toEqual([768, 512]);
    expect(inputSize(4000, 200)).toEqual([1024, 64]);
    expect([...alpha(new Float32Array([2, 6]), true)].filter((_, i) => i % 4 === 3)).toEqual([0, 255]);
  });
  test("writes subtitles", () => {
    const parts = [{ timestamp: [0, 2.5] as [number, number], text: " Hello. " }, { timestamp: [3601, null] as [number, null], text: "Bye" }];
    expect(toSrt(parts, 3602)).toBe("1\n00:00:00,000 --> 00:00:02,500\nHello.\n\n2\n01:00:01,000 --> 01:00:02,000\nBye\n");
  });
});
