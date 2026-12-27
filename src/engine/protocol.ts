import type { EngineFile, InputValues, OptionValues, Output, Suggestion, ToolErrorInfo } from "./core/contract";
import type { Command } from "./detect";

/** Messages between the bridge and a worker. */
export interface Calls {
  run: { args: { slug: string; inputs: InputValues; options: OptionValues }; result: { output: Output; milliseconds: number } };
  load: { args: { slug: string }; result: null };
  detect: { args: { text: string }; result: Suggestion[] };
  command: { args: { line: string }; result: Command | null };
  identify: { args: { files: EngineFile[] }; result: EngineFile[] };
  samples: { args: { slug: string }; result: EngineFile[] };
}
export type CallName = keyof Calls;

export type Request = { [K in CallName]: { type: "call"; id: number; call: K; args: Calls[K]["args"] } }[CallName] | { type: "cancel"; id: number };

export type Response =
  | { type: "result"; id: number; result: unknown }
  | { type: "error"; id: number; error: ToolErrorInfo }
  | { type: "progress"; id: number; fraction: number; label?: string };
