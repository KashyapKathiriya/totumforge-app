/**
 * The tool contract. Every tool declares its inputs and options once, as plain data.
 * The interface, presets, search and tests are all built from that declaration.
 */

export type CategoryId =
  "developer" | "text" | "data" | "pdf" | "images" | "design" | "security" | "files" | "calculate" | "media" | "everyday" | "ai";

/* ---------- Options ---------- */

export type OptionValue = string | number | boolean;
export type OptionValues = Record<string, OptionValue>;

interface OptionBase {
  id: string;
  label: string;
  hint?: string;
  /** Shown under "More options". */
  advanced?: boolean;
  /** Only shown while another option has one of these values. */
  when?: { option: string; is: OptionValue[] };
}

export interface ChoiceOption extends OptionBase {
  type: "choice";
  default: string;
  choices: { value: string; label: string }[];
}
export interface SwitchOption extends OptionBase {
  type: "switch";
  default: boolean;
}
export interface RangeOption extends OptionBase {
  type: "range";
  default: number;
  min: number;
  max: number;
  unit?: string;
}
export interface TextOption extends OptionBase {
  type: "text";
  default: string;
  placeholder?: string;
  mono?: boolean;
  /** Masked on screen and never saved. */
  secret?: boolean;
}
export interface ColorOption extends OptionBase {
  type: "color";
  default: string;
}
export type Option = ChoiceOption | SwitchOption | RangeOption | TextOption | ColorOption;

/* ---------- Inputs ---------- */

export interface EngineFile {
  name: string;
  blob: Blob;
  /** Detected from the content, not from the name. */
  type?: string;
}

export interface TextInput {
  id: string;
  kind: "text";
  label: string;
  placeholder: string;
  sample: string;
  format?: "plain" | "code" | "wrap";
  /** Also takes one file of any type in place of text. */
  acceptsFile?: boolean;
}

/** A setting for one file in the list, such as its page range. */
export type FileField = TextOption & {
  /** Only shown after the file fails with this error. */
  onError?: ToolErrorCode;
};

export interface FilesInput {
  id: string;
  kind: "files";
  label: string;
  hint: string;
  /** Detected MIME types. */
  accept: string[];
  /** "each" runs the tool once per file. "together" runs it once with all of them, in order. */
  run: "each" | "together";
  min?: number;
  fields?: FileField[];
}

export type ToolInput = TextInput | FilesInput;

export interface FileItem extends EngineFile {
  fields?: Record<string, string>;
}
export type InputValue = string | EngineFile | FileItem[];
export type InputValues = Record<string, InputValue>;

/* ---------- Outputs ---------- */

export type TextFormat = "plain" | "json";

export interface TextOutput {
  kind: "text";
  value: string;
  format: TextFormat;
  /** Short facts for the status line. */
  facts: string[];
}
export interface RecordOutput {
  kind: "record";
  rows: { label: string; value: string }[];
  facts: string[];
}
export interface FileOutput {
  kind: "file";
  file: EngineFile;
  facts: string[];
  /** Pixel sizes, when the file is an image made from another image. */
  image?: { from: { width: number; height: number }; to: { width: number; height: number } };
}
export type Output = TextOutput | RecordOutput | FileOutput;

/* ---------- Errors ---------- */

export type ToolErrorCode =
  "invalid_input" | "unsupported_format" | "too_large" | "password_required" | "browser_unsupported" | "asset_unavailable" | "cancelled" | "internal";

export interface ToolErrorInfo {
  code: ToolErrorCode;
  /** What failed, in plain words. */
  message: string;
  /** How to fix it. */
  fix?: string;
  at?: { line: number; column: number };
  /** Index of the file that failed. */
  file?: number;
  /** The library's own message. Shown only under "Details". */
  details?: string;
}

export class ToolError extends Error {
  readonly info: ToolErrorInfo;
  constructor(code: ToolErrorCode, message: string, more: Omit<ToolErrorInfo, "code" | "message"> = {}) {
    super(message);
    this.name = "ToolError";
    this.info = { code, message, ...more };
  }
}

/* ---------- Declaration ---------- */

export interface ToolDeclaration {
  /** Permanent. Used in the address, saved pins and presets. */
  slug: string;
  /** Row in the tool catalogue. */
  ref: string;
  name: string;
  description: string;
  category: CategoryId;
  /** Other words people search for. */
  aliases: string[];
  layout: "transform" | "generator" | "files";
  inputs: ToolInput[];
  options: Option[];
  /** "none": nothing leaves or arrives. "assets": downloads an engine. "data": sends the input out. */
  network: "none" | "assets" | "data";
  asset?: { name: string; size: string; from: string };
  /** Never written to history, addresses or presets. */
  sensitive?: boolean;
  /** Stop the run after this many milliseconds. */
  timeout?: number;
  /** One-line commands for the search box, such as "b64 hello". */
  commands?: { name: string; options?: OptionValues; argument?: string }[];
}

export interface RunContext {
  signal: AbortSignal;
  /** Fraction from 0 to 1, with a short label for the current stage. */
  progress: (fraction: number, label?: string) => void;
}

export type RunTool = (inputs: InputValues, options: OptionValues, context: RunContext) => Output | Promise<Output>;

export interface Suggestion {
  slug: string;
  why: string;
  options?: OptionValues;
}
/** Says whether some text suits a tool. Higher scores come first. */
export type DetectTool = (text: string) => { score: number; why: string; options?: OptionValues } | null;

export interface Sample {
  name: string;
  inputs?: InputValues;
  options?: OptionValues;
  /** Exact text, or a function that throws when the output is wrong. */
  expect?: string | ((output: Output) => void | Promise<void>);
  error?: ToolErrorCode;
}

/* ---------- Helpers for declarations ---------- */

export const defineTool = <const T extends ToolDeclaration>(tool: T): ToolDeclaration => tool;

export const defaultOptions = (tool: Pick<ToolDeclaration, "options">): OptionValues =>
  Object.fromEntries(tool.options.map((option) => [option.id, option.default]));

/** Fills gaps with defaults and drops values that the option does not allow. */
export function cleanOptions(tool: Pick<ToolDeclaration, "options">, given: OptionValues = {}): OptionValues {
  return Object.fromEntries(
    tool.options.map((option) => {
      const value = given[option.id];
      switch (option.type) {
        case "choice":
          return [option.id, option.choices.some((c) => c.value === value) ? (value as string) : option.default];
        case "switch":
          return [option.id, typeof value === "boolean" ? value : option.default];
        case "range": {
          const number = Math.round(Number(value));
          const usable = value !== undefined && value !== "" && Number.isFinite(number);
          return [option.id, usable ? Math.min(option.max, Math.max(option.min, number)) : option.default];
        }
        case "color":
          return [option.id, typeof value === "string" && /^#[\da-f]{6}$/i.test(value) ? value : option.default];
        case "text":
          return [option.id, typeof value === "string" ? value : option.default];
      }
    }),
  );
}
