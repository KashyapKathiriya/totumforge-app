import type { Step } from "./pipelines";

/** A pipeline to start from, with a little text to run it on. */
export interface Template {
  name: string;
  line: string;
  steps: Step[];
  sample: string;
}

export const TEMPLATES: Template[] = [
  {
    name: "Tidy a list",
    line: "Trim the lines, drop repeats and sort",
    steps: [
      { slug: "text-cleaner", options: { blank: "none", unique: true } },
      { slug: "line-tools", options: { action: "sort" } },
    ],
    sample: "  walnut \noak\n\nash\noak\n  maple",
  },
  {
    name: "Make a log safe to share",
    line: "Clean it up, then hide addresses, numbers and keys",
    steps: [
      { slug: "text-cleaner", options: {} },
      { slug: "text-redactor", options: {} },
    ],
    sample: "Login   from 192.168.1.20 for sam@example.com\nretry with token=9f8e7d6c5b4a",
  },
  {
    name: "JSON to a spreadsheet",
    line: "Check the JSON, then turn the list into CSV",
    steps: [
      { slug: "json-formatter", options: {} },
      { slug: "data-converter", options: { from: "json", to: "csv" } },
    ],
    sample: '[{"id":1,"name":"chisel","price":12.5},{"id":2,"name":"bar clamp","price":8}]',
  },
  {
    name: "Names for code",
    line: "Drop repeated names and write them as CONSTANT_CASE",
    steps: [
      { slug: "line-tools", options: { action: "unique", trim: true, empty: true } },
      { slug: "case-converter", options: { case: "constant" } },
    ],
    sample: "max retries\nbase url\nmax retries\ntime out seconds",
  },
];

const KIND = "totumforge-pipeline";
const MOST_STEPS = 30;

/** A pipeline as a file to keep or hand on. It holds the steps and their settings, never the input. */
export const writeRecipe = (name: string, steps: Step[]) =>
  JSON.stringify({ type: KIND, version: 1, name, steps: steps.map(({ slug, options }) => ({ slug, options })) }, null, 2);

/** Reads such a file. Says why when it cannot. */
export function readRecipe(text: string): { name: string; steps: unknown[] } | string {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return "That file is not a pipeline.";
  }
  const file = data as { type?: unknown; version?: unknown; name?: unknown; steps?: unknown } | null;
  if (file?.type !== KIND || !Array.isArray(file.steps)) return "That file is not a pipeline.";
  if (file.version !== 1) return "That pipeline was made by a newer version of TotumForge.";
  if (file.steps.length > MOST_STEPS) return `A pipeline can hold up to ${MOST_STEPS} steps.`;
  return { name: typeof file.name === "string" ? file.name.slice(0, 60) : "", steps: file.steps };
}
