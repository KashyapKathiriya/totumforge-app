import {
  cleanOptions,
  ToolError,
  type EngineFile,
  type InputValues,
  type OptionValues,
  type Output,
  type RunContext,
  type RunTool,
  type ToolErrorInfo,
} from "./core/contract";
import { DECLARATIONS } from "./registry.generated";
import { RUNNERS, SAMPLE_FILES } from "./runners.generated";

/** A tool in a folder has its own code. The rest are conversions, which share theirs. */
async function runnerOf(slug: string): Promise<{ run: RunTool; load?: () => Promise<unknown> }> {
  if (Object.hasOwn(RUNNERS, slug)) return RUNNERS[slug]();
  return (await import("./convert/route")).routeRunner(slug);
}

/** Loads a tool's code on first use and runs it. */
export async function runTool(slug: string, inputs: InputValues, options: OptionValues, context: RunContext): Promise<Output> {
  const tool = DECLARATIONS.find((t) => t.slug === slug);
  if (!tool) throw new ToolError("internal", `There is no tool called ${slug}.`);
  let runner;
  try {
    runner = await runnerOf(slug);
  } catch (error) {
    throw new ToolError("asset_unavailable", `${tool.name} could not be loaded.`, {
      fix: "Check that the app is still running, then reload the page.",
      details: error instanceof Error ? error.message : undefined,
    });
  }
  context.signal.throwIfAborted();
  return runner.run(inputs, cleanOptions(tool, options), context);
}

export async function sampleFiles(slug: string): Promise<EngineFile[]> {
  if (Object.hasOwn(RUNNERS, slug)) {
    const load = SAMPLE_FILES[slug];
    return load ? (await load()).sampleFiles() : [];
  }
  return (await import("./convert/route")).routeSamples(slug);
}

/**
 * Fetches everything a tool needs, without running it, so that it is at hand once the network is gone.
 * A module that imports more while it runs exports `load` for that.
 */
export async function loadTool(slug: string): Promise<null> {
  const runner = await runnerOf(slug);
  await runner.load?.();
  await SAMPLE_FILES[slug]?.();
  return null;
}

/** Every failure reaches the interface in one shape. */
export function describeError(error: unknown): ToolErrorInfo {
  if (error instanceof ToolError) return error.info;
  if (error instanceof DOMException && error.name === "AbortError") return { code: "cancelled", message: "Stopped." };
  return {
    code: "internal",
    message: "Something went wrong inside this tool.",
    fix: "Try again with a smaller or simpler input.",
    details: error instanceof Error ? error.message : String(error),
  };
}
