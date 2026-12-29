import { describe, expect, test } from "vitest";
import { ToolError, type Sample } from "@/engine/core/contract";
import { DECLARATIONS } from "@/engine/registry.generated";
import { runTool } from "@/engine/run";

// Every tool ships its own samples. This suite runs them all, so it grows with the catalogue.
const modules = import.meta.glob<{ default: Sample[] | (() => Promise<Sample[]>) }>("../../src/engine/tools/*/samples.ts", { eager: true });

// Conversion routes have no folder; convert.test.ts runs those.
for (const tool of DECLARATIONS.filter((tool) => !tool.ref.startsWith("CNV-"))) {
  const source = modules[`../../src/engine/tools/${tool.slug}/samples.ts`].default;
  const samples = typeof source === "function" ? await source() : source;
  if (!samples.length) continue;

  describe(tool.name, () => {
    test.each(samples)("$name", async ({ inputs = {}, options = {}, expect: wanted, error }) => {
      const context = { signal: new AbortController().signal, progress: () => {} };
      const run = runTool(tool.slug, inputs, options, context);
      if (error) {
        const thrown = await run.then(
          () => null,
          (reason: unknown) => reason,
        );
        expect(thrown).toBeInstanceOf(ToolError);
        expect((thrown as ToolError).info).toMatchObject({ code: error, message: expect.any(String), fix: expect.any(String) });
        return;
      }
      const output = await run;
      if (typeof wanted === "function") return wanted(output);
      expect(output.kind).toBe("text");
      expect(output.kind === "text" && output.value).toBe(wanted);
    });
  });
}
