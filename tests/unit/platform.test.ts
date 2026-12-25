import { describe, expect, test, vi } from "vitest";
import { getTool, ToolError, type Output } from "@/bridge";
import { addEntry, cleanHistory, describeInputs, MAX_ENTRIES, MERGE_WINDOW, recordRun, storedOptions, type HistoryEntry } from "@/visual/lib/history";
import { cleanPipelines, eligibleTools, isEligible, runPipeline, storedStep } from "@/visual/lib/pipelines";

const secretTool = getTool("hash-generator")!;
const secret = secretTool.options.find((option) => option.type === "text" && option.secret)!;
const entry = (over: Partial<HistoryEntry> = {}): HistoryEntry => ({
  id: "a",
  at: 1000,
  slug: "json-formatter",
  options: {},
  inputs: [{ name: "Input", size: 3 }],
  ...over,
});

describe("history", () => {
  test("secret options are never kept", () => {
    expect(storedOptions(secretTool, { [secret.id]: "hunter2" })).not.toHaveProperty(secret.id);
  });
  test("inputs are named and measured, never copied", () => {
    const tool = getTool("json-formatter")!;
    const [input] = tool.inputs;
    expect(describeInputs(tool, { [input.id]: "héllo" })).toEqual([{ name: input.label, size: 6 }]);
    expect(describeInputs(tool, { [input.id]: { name: "a.json", blob: new Blob(["ab"]) } })).toEqual([{ name: "a.json", size: 2 }]);
    expect(describeInputs(tool, { [input.id]: "" })).toEqual([]);
  });
  test("sensitive tools are never written", () => {
    const setItem = vi.fn();
    vi.stubGlobal("localStorage", { getItem: () => null, setItem });
    const tool = getTool("jwt-decoder")!;
    expect(tool.sensitive).toBe(true);
    recordRun(tool, {}, {});
    expect(setItem).not.toHaveBeenCalled();
    recordRun(getTool("json-formatter")!, {}, { input: "{}" });
    expect(setItem).toHaveBeenCalled();
    vi.unstubAllGlobals();
    expect(cleanHistory({ entries: [entry({ slug: "jwt-decoder" }), entry({ slug: "gone" })] }).entries).toEqual([]);
  });
  test("close runs merge, later ones do not, and the list is capped", () => {
    const one = { enabled: true, entries: [entry()] };
    expect(addEntry(one, entry({ id: "b", at: 2000 })).entries).toMatchObject([{ id: "a", at: 2000 }]);
    expect(addEntry(one, entry({ id: "b", at: 1000 + MERGE_WINDOW })).entries).toHaveLength(2);
    expect(addEntry(one, entry({ id: "b", inputs: [{ name: "other.json", size: 3 }] })).entries).toHaveLength(2);
    const full = { enabled: true, entries: Array.from({ length: MAX_ENTRIES }, (_, i) => entry({ id: `${i}`, slug: "word-counter" })) };
    expect(addEntry(full, entry({ id: "new" })).entries).toHaveLength(MAX_ENTRIES);
  });
  test("off means nothing is added, and stays off", () => {
    const off = { enabled: false, entries: [] };
    expect(addEntry(off, entry())).toBe(off);
    expect(cleanHistory(off).enabled).toBe(false);
  });
});

describe("pipelines", () => {
  const text = (value: string): Output => ({ kind: "text", value, format: "plain", facts: [] });
  const steps = [
    { slug: "url-encoder", options: {} },
    { slug: "case-converter", options: {} },
    { slug: "slug-generator", options: {} },
  ];
  test("only one required text input with text out", () => {
    expect(isEligible(getTool("json-formatter")!)).toBe(true);
    for (const slug of ["word-counter", "text-diff", "uuid-generator", "pdf-merge", "jwt-decoder"])
      expect(isEligible(getTool(slug)!), slug).toBe(false);
    expect(eligibleTools().length).toBeGreaterThan(10);
  });
  test("each output feeds the next step", async () => {
    const results = await runPipeline(steps, "x", async (slug, inputs) => text(`${Object.values(inputs)[0]}>${slug}`));
    expect(results.at(-1)?.output?.value).toBe("x>url-encoder>case-converter>slug-generator");
  });
  test("a failure is kept on its step and the rest are skipped", async () => {
    const results = await runPipeline(steps, "x", async (slug) => {
      if (slug === "case-converter") throw new ToolError("invalid_input", "Bad.");
      return text("y");
    });
    expect(results.map((result) => result.status)).toEqual(["done", "failed", "skipped"]);
    expect(results[1].error?.message).toBe("Bad.");
  });
  test("output that is not text, empty input and unknown tools fail clearly", async () => {
    const [notText] = await runPipeline(steps, "x", async () => ({ kind: "record", rows: [], facts: [] }));
    expect(notText.error?.message).toContain("did not make text");
    const [empty] = await runPipeline(steps, "  ", async () => text("y"));
    expect(empty.status).toBe("failed");
    const [unknown] = await runPipeline([{ slug: "gone", options: {} }], "x", async () => text("y"));
    expect(unknown.error?.message).toContain("gone");
  });
  test("saved steps drop secrets and bad data", () => {
    expect(storedStep({ slug: secretTool.slug, options: { [secret.id]: "hunter2" } }).options).not.toHaveProperty(secret.id);
    expect(cleanPipelines([{ id: "1", name: "n", steps: [{ slug: "json-formatter" }, 4] }, null])).toMatchObject([
      { id: "1", steps: [{ slug: "json-formatter" }] },
    ]);
    expect(cleanPipelines("nonsense")).toEqual([]);
  });
  test("real tools run as steps", { timeout: 60_000 }, async () => {
    const { runTool } = await import("@/engine/run");
    const { defaultOptions, sampleInputs } = await import("@/bridge");
    for (const slug of ["json-formatter", "base64-converter", "url-encoder", "case-converter", "slug-generator", "line-tools"]) {
      const tool = getTool(slug)!;
      const options = defaultOptions(tool);
      const context = { signal: new AbortController().signal, progress: () => {} };
      const [result] = await runPipeline([{ slug, options }], Object.values(sampleInputs(tool, options))[0], (s, i, o) => runTool(s, i, o, context));
      expect(result.status, slug).toBe("done");
    }
  });
  test("every tool offered as a step returns text", { timeout: 300_000 }, async () => {
    const { runTool } = await import("@/engine/run");
    const { defaultOptions, sampleInputs } = await import("@/bridge");
    const wrong: string[] = [];
    for (const tool of eligibleTools()) {
      const context = { signal: new AbortController().signal, progress: () => {} };
      try {
        const options = defaultOptions(tool);
        const output = await runTool(tool.slug, sampleInputs(tool, options), options, context);
        if (output.kind !== "text") wrong.push(`${tool.slug} ${output.kind}`);
      } catch (error) {
        wrong.push(`${tool.slug} ${String(error)}`);
      }
    }
    expect(wrong).toEqual([]);
  });
});
