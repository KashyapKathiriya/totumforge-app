import { describe, expect, it } from "vitest";
import { defaultOptions, sampleInputs, textInputs, type OptionValues, type ToolDeclaration } from "@/bridge";
import { runTool } from "@/engine/run";
import { checkFit } from "@/visual/lib/fit";
import { eligibleTools, runPipeline, type Step } from "@/visual/lib/pipelines";
import { TEMPLATES } from "@/visual/lib/recipes";

const execute = (slug: string, inputs: Parameters<typeof runTool>[1], options: OptionValues) =>
  runTool(slug, inputs, options, { signal: new AbortController().signal, progress: () => {} });
const sample = (tool: ToolDeclaration, options: OptionValues) => {
  const main = textInputs(tool, options).find((input) => !input.optional)!;
  return String(sampleInputs(tool, options)[main.id]);
};
const step = (slug: string, options: OptionValues = {}): Step => ({ slug, options });

describe("whether pipeline steps fit", () => {
  it("says which step will not get what it reads", () => {
    const steps = [step("data-converter", { from: "json", to: "yaml" }), step("json-formatter")];
    expect(checkFit(steps, "{}")).toEqual([undefined, "This step reads JSON, but step 1 makes YAML."]);
  });
  it("looks at the typed input for the first step", () => {
    expect(checkFit([step("json-formatter")], "walnut")[0]).toContain("does not look like it");
    expect(checkFit([step("json-formatter")], "")[0]).toBeUndefined();
  });
  it("says nothing about the templates", () => {
    for (const template of TEMPLATES) expect(checkFit(template.steps, template.sample).filter(Boolean), template.name).toEqual([]);
  });
  it("says nothing about a tool's own sample", () => {
    for (const tool of eligibleTools()) {
      const options = defaultOptions(tool);
      expect(checkFit([step(tool.slug, options)], sample(tool, options))[0], tool.slug).toBeUndefined();
    }
  });
  // Every pair of tools: a warning must never be given for two steps that in fact work together.
  it("warns only about pairs that do not work", async () => {
    const wrong: string[] = [];
    for (const first of eligibleTools()) {
      const options = defaultOptions(first);
      for (const second of eligibleTools()) {
        const steps = [step(first.slug, options), step(second.slug, defaultOptions(second))];
        const warning = checkFit(steps, sample(first, options))[1];
        // A table tool reads any text as a table of one column, so running cannot settle those.
        if (!warning || warning.includes("reads a table")) continue;
        const results = await runPipeline(steps, sample(first, options), execute);
        if (results[1].status === "done") wrong.push(`${first.slug} then ${second.slug}`);
      }
    }
    expect(wrong).toEqual([]);
  }, 60_000);
});
