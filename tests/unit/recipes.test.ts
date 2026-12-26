import { describe, expect, it } from "vitest";
import { getTool } from "@/bridge";
import { runTool } from "@/engine/run";
import { isEligible, runPipeline } from "@/visual/lib/pipelines";
import { readRecipe, TEMPLATES, writeRecipe } from "@/visual/lib/recipes";
import { TASKS } from "@/visual/lib/tasks";

describe("pipeline templates", () => {
  for (const template of TEMPLATES)
    it(`runs: ${template.name}`, async () => {
      for (const step of template.steps) expect(isEligible(getTool(step.slug)!)).toBe(true);
      const results = await runPipeline(template.steps, template.sample, async (slug, inputs, options) => runTool(slug, inputs, options, { signal: new AbortController().signal, progress: () => {} }));
      expect(results.map((result) => result.error?.message ?? result.status)).toEqual(template.steps.map(() => "done"));
    });
});

describe("pipeline files", () => {
  it("reads back what it wrote", () => {
    const steps = [{ slug: "case-converter", options: { case: "upper" } }];
    expect(readRecipe(writeRecipe("Shout", steps))).toEqual({ name: "Shout", steps });
  });
  it("says why it cannot read a file", () => {
    expect(readRecipe("nonsense")).toBe("That file is not a pipeline.");
    expect(readRecipe("null")).toBe("That file is not a pipeline.");
    expect(readRecipe('{"type":"totumforge-pipeline","version":2,"steps":[]}')).toContain("newer version");
  });
});

describe("common tasks", () => {
  it("name tools that exist", () => {
    for (const task of TASKS) for (const slug of task.tools) expect(getTool(slug), slug).toBeDefined();
  });
});
