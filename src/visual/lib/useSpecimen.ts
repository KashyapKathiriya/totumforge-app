import { useEffect, useState } from "react";
import { cleanOptions, run, sampleFiles, sampleInputs, type EngineFile, type InputValues, type Output, type ToolDeclaration } from "@/bridge";

export interface Specimen {
  output?: Output;
  /** The sample files that went in. */
  sources: EngineFile[];
}

/** The tool's real result for its own sample. A tool that needs a download only shows the sample. */
export function useSpecimen(tool: ToolDeclaration, enabled = true): Specimen | null {
  const [shown, setShown] = useState<{ slug: string; specimen: Specimen } | null>(null);
  useEffect(() => {
    // A screen has no result to show. SpecimenView draws a still picture of it.
    if (!enabled || tool.layout === "view") return;
    const controller = new AbortController();
    const show = (specimen: Specimen) => !controller.signal.aborted && setShown({ slug: tool.slug, specimen });
    void (async () => {
      const [input] = tool.inputs;
      const options = cleanOptions(tool, { count: 5 });
      const files = input?.kind === "files" ? await sampleFiles(tool.slug) : [];
      if (tool.asset || tool.manual || controller.signal.aborted) return show({ sources: files });
      const inputs: InputValues =
        input?.kind === "files" ? { [input.id]: input.run === "each" ? files.slice(0, 1) : files } : sampleInputs(tool, options);
      const { output } = await run(tool.slug, inputs, options, { signal: controller.signal });
      show({ output, sources: files });
    })().catch(() => {
      // The name and the description are still there.
    });
    return () => controller.abort();
  }, [tool, enabled]);
  return shown?.slug === tool.slug ? shown.specimen : null;
}
