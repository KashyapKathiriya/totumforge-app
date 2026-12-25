import { runInNewContext } from "node:vm";
import { describe, expect, test, vi } from "vitest";
import { describeBackup, readBackup, screenData, writeBackup } from "@/visual/lib/backup";
import { SANDBOX, SANDBOX_PAGE, SANDBOX_POLICY, workerSource } from "@/visual/lib/customSandbox";
import { cleanCustomTools, isCustomTool, optionValue, toOption, type CustomTool } from "@/visual/lib/customTools";

const tool: CustomTool = {
  id: "a1",
  name: "Shout",
  description: "",
  inputs: [{ id: "text", label: "Text" }],
  options: [{ id: "mark", label: "Mark", type: "choice", default: "!", choices: "!, ?" }],
  code: "function run(inputs, options) { return inputs.text.toUpperCase() + options.mark; }",
};
const file = (tools: unknown) => JSON.stringify({ app: "totumforge", version: 1, data: { "totumforge.custom-tools": tools } });

/** Stands in for the worker: runs the source and hands it one message. */
async function runWorker(code: string, inputs = {}, options = {}) {
  let receive: (event: unknown) => void = () => {};
  return new Promise((resolve) => {
    const scope = { addEventListener: (_: string, listener: typeof receive) => (receive = listener), postMessage: resolve };
    runInNewContext(workerSource(code), { ...scope, self: scope });
    receive({ data: { inputs, options } });
  });
}

describe("custom tools", () => {
  test("go out with an export and come back the same", () => {
    const data = screenData({ getItem: (key) => (key === "totumforge.custom-tools" ? JSON.stringify([tool]) : null) });
    const back = readBackup(writeBackup({ data }));
    expect(back.data).toEqual({ "totumforge.custom-tools": [tool] });
    expect(describeBackup(back)).toEqual(["Saved custom tools"]);
  });

  test("reading an imported file does not run its code", () => {
    const ran = vi.fn();
    vi.stubGlobal("ran", ran);
    readBackup(file([{ ...tool, code: "ran()" }]));
    expect(ran).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  test("damaged tools are refused on import and dropped from storage", () => {
    const bad = [
      { ...tool, code: 1 },
      { ...tool, inputs: [{ id: "__proto__", label: "x" }] },
      { ...tool, inputs: [tool.inputs[0], tool.inputs[0]] },
      { ...tool, options: [{ ...tool.options[0], type: "file" }] },
      { ...tool, code: "x".repeat(100_001) },
      null,
    ];
    for (const item of bad) {
      expect(isCustomTool(item)).toBe(false);
      expect(() => readBackup(file([item]))).toThrow("custom tools");
    }
    expect(cleanCustomTools([...bad, tool])).toEqual([tool]);
    expect(cleanCustomTools("nothing")).toEqual([]);
  });

  test("options get a usable default and ignore a value that no longer fits", () => {
    const choice = toOption(tool.options[0]);
    expect(choice.default).toBe("!");
    expect(optionValue(choice, "?")).toBe("?");
    expect(optionValue(choice, "gone")).toBe("!");
    expect(optionValue(choice, true)).toBe("!");
    expect(toOption({ ...tool.options[0], type: "number", default: "seven" }).default).toBe(0);
    expect(toOption({ ...tool.options[0], type: "switch", default: "true" }).default).toBe(true);
  });

  test("the sandbox has its own origin and allows no connection", () => {
    expect(SANDBOX).toBe("allow-scripts");
    expect(SANDBOX_POLICY).toContain("default-src 'none'");
    expect(SANDBOX_POLICY).not.toMatch(/connect-src|'self'|https?:/);
    expect(SANDBOX_PAGE).toContain(SANDBOX_POLICY);
  });

  test("the worker returns what run gives, or says what went wrong", async () => {
    await expect(runWorker(tool.code, { text: "oak" }, { mark: "?" })).resolves.toEqual({ ok: true, text: "OAK?" });
    await expect(runWorker("const run = async () => ({ a: 1 });")).resolves.toEqual({ ok: true, text: '{\n  "a": 1\n}' });
    await expect(runWorker("")).resolves.toEqual({ ok: false, text: "Write a function named run." });
    await expect(runWorker("function run() {}")).resolves.toEqual({ ok: false, text: "run returned nothing." });
    await expect(runWorker("function run() { throw new Error('no'); }")).resolves.toEqual({ ok: false, text: "no" });
  });
});
