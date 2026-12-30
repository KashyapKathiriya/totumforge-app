import { describe, expect, test } from "vitest";
import { cleanOptions } from "@/engine/core/contract";
import { runTool } from "@/engine/run";
import { getTool } from "@/bridge";
import { GUIDES } from "@/visual/lib/guides";
import { categories } from "@/visual/lib/categories";

test("every category has a guide, and every link between guides leads somewhere", () => {
  expect(categories.filter((category) => !GUIDES.some((guide) => getTool(guide.tool)!.category === category.id))).toEqual([]);
  const slugs = new Set(GUIDES.map((guide) => guide.slug));
  for (const guide of GUIDES) {
    expect(guide.related.filter((slug) => !slugs.has(slug) || slug === guide.slug)).toEqual([]);
    expect(new Set(guide.sections.map((section) => section.id)).size).toBe(guide.sections.length);
  }
});

// What a guide says the tool returns is what the tool returns.
for (const guide of GUIDES) {
  const examples = guide.sections.flatMap((section) => section.blocks.flatMap((block) => ("example" in block ? [block.example] : [])));
  if (!examples.length) continue;
  describe(guide.title, () => {
    test.each(examples)("$caption", async ({ inputs, options, output }) => {
      const context = { signal: new AbortController().signal, progress: () => {} };
      const result = await runTool(guide.tool, inputs, cleanOptions(getTool(guide.tool)!, options), context);
      if (result.kind === "record") {
        const lines = result.rows.map((row) => `${row.label}: ${row.value}`);
        expect(lines).toEqual(expect.arrayContaining(output.split("\n")));
      } else expect(result.kind === "text" && result.value).toBe(output);
    });
  });
}

test("every listed guide has an article", () => {
  expect(GUIDES.filter((guide) => !guide.intro || !guide.sections?.length)).toEqual([]);
});
