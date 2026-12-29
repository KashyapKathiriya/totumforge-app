/**
 * The only link between the tool engine and the interface.
 * The interface imports from here and from nowhere else in the engine.
 */
import type { EngineFile, FileItem, InputValues, OptionValues, Output, Suggestion, ToolDeclaration } from "@/engine/core/contract";
import type { Command } from "@/engine/detect";
import { formatOfName } from "@/engine/convert/formats";
import { DECLARATIONS } from "@/engine/registry.generated";
import { WorkerPool } from "./pool";
import { toSpeech } from "./speech";

export { applies, cleanOptions, defaultOptions, sampleInputs, textInputs, ToolError } from "@/engine/core/contract";
export { formatBytes } from "@/engine/core/files";
export { parsePages } from "@/engine/core/ranges";
export { formatOfName, getFormat, type Format } from "@/engine/convert/formats";
export { targetsOf } from "@/engine/convert/graph";
export type {
  CategoryId,
  DiffOutput,
  DiffRow,
  DiffSide,
  EngineFile,
  FileField,
  FileItem,
  FileOutput,
  FilesInput,
  InputValue,
  InputValues,
  Option,
  OptionValue,
  OptionValues,
  Output,
  RecordOutput,
  Suggestion,
  TextInput,
  TextOutput,
  ToolDeclaration,
  ToolErrorInfo,
} from "@/engine/core/contract";
export type { Command } from "@/engine/detect";

export const tools: readonly ToolDeclaration[] = DECLARATIONS;
export const getTool = (slug: string) => tools.find((tool) => tool.slug === slug);

let pool: WorkerPool | null = null;
const engine = () =>
  (pool ??= new WorkerPool(
    () => new Worker(new URL("../engine/worker.ts", import.meta.url), { type: "module", name: "tool-engine" }),
    // Two at least, so a long job never blocks live typing.
    Math.min(4, Math.max(2, (navigator.hardwareConcurrency || 4) - 1)),
  ));

/** New workers from now on, so that what they load passes through a service worker that just took over. */
export const restartWorkers = () => pool?.recycle();

export interface RunResult {
  output: Output;
  milliseconds: number;
}
export interface RunSettings {
  signal?: AbortSignal;
  onProgress?: (fraction: number, label?: string) => void;
}

export const run = async (slug: string, inputs: InputValues, options: OptionValues, settings: RunSettings = {}): Promise<RunResult> => {
  const tool = getTool(slug);
  // Sound can only be decoded by the page, so it happens here, on the way to the engine.
  for (const input of tool?.inputs ?? []) {
    if (input.kind !== "files" || !input.decode) continue;
    inputs = { ...inputs, [input.id]: await toSpeech(inputs[input.id] as FileItem[]) };
  }
  return engine().call("run", { slug, inputs, options }, { timeout: tool?.timeout, ...settings });
};

/** Fetches a tool's code and the files it needs, without running it. */
export const loadTool = (slug: string): Promise<null> => engine().call("load", { slug });

/** Which tools suit this text, best first. */
export const detect = (text: string): Promise<Suggestion[]> => engine().call("detect", { text });

/** Reads a one-line command such as "b64 hello". */
export const parseCommand = (line: string): Promise<Command | null> => engine().call("command", { line });

/** Adds the real type of each file, read from its content. */
export const identify = (files: EngineFile[]): Promise<EngineFile[]> => engine().call("identify", { files });

export const sampleFiles = (slug: string): Promise<EngineFile[]> => engine().call("samples", { slug });

/** Tools that take every one of these files. The files must be identified first. */
export const toolsForFiles = (files: EngineFile[]): ToolDeclaration[] =>
  // A file fits dozens of conversions. The one tool that offers them all stands in for them.
  tools.filter((tool) => !tool.ref.startsWith("CNV-") && (tool.slug !== "convert-anything" || files.every((file) => formatOfName(file.name))) && (tool.slug === "convert-anything" || tool.inputs.some((input) =>
      input.kind === "files" ? files.every((file) => input.accept.includes(file.type ?? "")) : input.acceptsFile && files.length === 1,
    )));
