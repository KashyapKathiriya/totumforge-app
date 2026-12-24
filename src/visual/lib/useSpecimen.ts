import { useEffect, useState } from "react";
import { cleanOptions, run, sampleFiles, type EngineFile, type InputValues, type Output, type ToolDeclaration } from "@/bridge";

export interface Specimen {
  output?: Output;
  /** The sample files that went in. */
  sources: EngineFile[];
}

/** The tool's real result for its own sample. A tool that needs a download only shows the sample. */
export function useSpecimen(tool: ToolDeclaration, enabled = true): Specimen | null {
  const [shown, setShown] = useState<{ slug: string; specimen: Specimen } | null>(null);
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    const show = (specimen: Specimen) => !controller.signal.aborted && setShown({ slug: tool.slug, specimen });
    void (async () => {
      const [input] = tool.inputs;
      const files = input?.kind === "files" ? await sampleFiles(tool.slug) : [];
      if (tool.asset || controller.signal.aborted) return show({ sources: files });
      const inputs: InputValues = !input
        ? {}
        : { [input.id]: input.kind === "text" ? input.sample : input.run === "each" ? files.slice(0, 1) : files };
      const { output } = await run(tool.slug, inputs, cleanOptions(tool, { count: 5 }), { signal: controller.signal });
      show({ output, sources: files });
    })().catch(() => {
      // The name and the description are still there.
    });
    return () => controller.abort();
  }, [tool, enabled]);
  return shown?.slug === tool.slug ? shown.specimen : null;
}
