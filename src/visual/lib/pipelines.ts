import {
  cleanOptions,
  defaultOptions,
  getTool,
  textInputs,
  ToolError,
  tools,
  type InputValues,
  type OptionValues,
  type Output,
  type TextOutput,
  type ToolDeclaration,
  type ToolErrorInfo,
} from "@/bridge";
import { storedOptions } from "./history";
import { persisted } from "./persisted";

/** Text tools in a chain, where the output of one is the input of the next. Saved on this device. */
export interface Step {
  slug: string;
  options: OptionValues;
}
export interface Pipeline {
  id: string;
  name: string;
  steps: Step[];
}

/** A declaration does not say what a tool returns, so the ones that never return text are listed here. */
const NOT_TEXT = new Set(
  (
    "social-counter invoice-maker receipt-maker calendar-file contact-card resume-builder " +
    "unicode-styles code-image ad-metrics color-converter commit-message cron-helper data-size duration-calculator git-reference hash-generator " +
    "http-reference jwt-decoder number-base password-hash password-strength prime-factors qr-code-generator " +
    "ratio-calculator roman-numerals statistics subnet-calculator symbols text-analyzer timestamp-converter " +
    "unix-permissions url-parser user-agent word-counter barcode-generator certificate-decoder color-blindness css-units placeholder-image social-image" +
    " font-inspector currency-converter subscription-cost function-plotter markdown-to-pdf number-checker gpa-calculator markdown-to-word"
  ).split(" "),
);

/** One required text input, and text comes out. */
export function isEligible(tool: ToolDeclaration, options: OptionValues = defaultOptions(tool)): boolean {
  if (NOT_TEXT.has(tool.slug) || tool.layout === "view" || tool.network !== "none" || tool.asset) return false;
  if (!tool.inputs.every((input) => input.kind === "text")) return false;
  const required = textInputs(tool, options).filter((input) => !input.optional);
  return required.length === 1 && required[0].field !== "image";
}
export const eligibleTools = () => tools.filter((tool) => isEligible(tool));

export interface StepResult {
  status: "done" | "failed" | "skipped";
  output?: TextOutput;
  error?: ToolErrorInfo;
}

type Execute = (slug: string, inputs: InputValues, options: OptionValues) => Promise<Output>;

const fail = (message: string, fix?: string): StepResult => ({ status: "failed", error: { code: "invalid_input", message, fix } });

async function runStep(step: Step, value: string, execute: Execute): Promise<StepResult> {
  const tool = getTool(step.slug);
  if (!tool) return fail(`There is no tool called ${step.slug}.`, "Remove this step.");
  const options = cleanOptions(tool, step.options);
  if (!isEligible(tool, options)) return fail(`${tool.name} cannot be a step with these options.`, "Change its options, or remove the step.");
  if (!value.trim()) return fail("There is nothing to work on.", "Type some input, or check the step before this one.");
  const inputs = Object.fromEntries(textInputs(tool, options).map((input) => [input.id, input.optional ? "" : value]));
  try {
    const output = await execute(tool.slug, inputs, options);
    if (output.kind !== "text") return fail(`${tool.name} did not make text, so nothing can follow it.`, "Change its options, or remove the step.");
    return { status: "done", output };
  } catch (error) {
    const info: ToolErrorInfo =
      error instanceof ToolError ? error.info : { code: "internal", message: "Something went wrong.", details: String(error) };
    return { status: "failed", error: info };
  }
}

/** Runs the steps in order. After a failure the rest are skipped. */
export async function runPipeline(steps: Step[], input: string, execute: Execute, onStep?: (results: StepResult[]) => void): Promise<StepResult[]> {
  const results: StepResult[] = [];
  let value = input;
  for (const step of steps) {
    const stopped = results.length > 0 && results.at(-1)!.status !== "done";
    const result: StepResult = stopped ? { status: "skipped" } : await runStep(step, value, execute);
    results.push(result);
    value = result.output?.value ?? "";
    onStep?.([...results]);
  }
  return results;
}

/** A step as it is saved: without secret options. An unknown tool is kept, so running says what is missing. */
export function storedStep({ slug, options }: Step): Step {
  const tool = getTool(slug);
  return { slug, options: tool ? storedOptions(tool, options) : {} };
}

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);

export function cleanPipelines(input: unknown): Pipeline[] {
  return (Array.isArray(input) ? input : []).flatMap((item): Pipeline[] => {
    if (!isObject(item) || typeof item.id !== "string" || typeof item.name !== "string" || !Array.isArray(item.steps)) return [];
    const steps = item.steps.flatMap((step) =>
      isObject(step) && typeof step.slug === "string"
        ? [storedStep({ slug: step.slug, options: (isObject(step.options) ? step.options : {}) as OptionValues })]
        : [],
    );
    return [{ id: item.id, name: item.name.slice(0, 60), steps }];
  });
}

export const pipelines = persisted("totumforge:pipelines", cleanPipelines);

/** Saving under the same id replaces the pipeline in place. */
export const savePipeline = ({ id, name, steps }: Pipeline) =>
  pipelines.update((list) => {
    const next = { id, name, steps: steps.map(storedStep) };
    return list.some((other) => other.id === id) ? list.map((other) => (other.id === id ? next : other)) : [...list, next];
  });
export const deletePipeline = (id: string) => pipelines.update((list) => list.filter((other) => other.id !== id));
