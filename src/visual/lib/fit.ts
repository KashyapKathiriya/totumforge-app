import { cleanOptions, getTool } from "@/bridge";
import type { Step } from "./pipelines";

/**
 * Whether the steps of a pipeline fit together, said before it is run. It speaks only when it is sure
 * what a step makes and what the next one reads. Where it cannot tell, it says nothing.
 */
type Shape = "json" | "yaml" | "toml" | "csv" | "tsv" | "xml" | "ini" | "base64" | "html" | "svg" | "percent" | "table" | "curl";

const NAMES: Record<Shape, string> = {
  json: "JSON",
  yaml: "YAML",
  toml: "TOML",
  csv: "CSV",
  tsv: "tab-separated text",
  xml: "XML",
  ini: "INI",
  base64: "Base64",
  html: "HTML",
  svg: "SVG",
  percent: "a URL-encoded string",
  table: "a table",
  curl: "a curl command",
};

type Values = Record<string, unknown>;
type Rule = (options: Values) => Shape | undefined;
const always =
  (shape: Shape): Rule =>
  () =>
    shape;
const when =
  (option: string, value: string, shape: Shape): Rule =>
  (options) =>
    options[option] === value ? shape : undefined;
const chosen =
  (option: string): Rule =>
  (options) =>
    options[option] === "auto" ? undefined : (options[option] as Shape);

/** What a step can only read. */
const READS: Record<string, Rule> = {
  "json-formatter": always("json"),
  "json-flattener": always("json"),
  "json-to-types": always("json"),
  "ndjson-tools": when("mode", "lines", "json"),
  "data-converter": chosen("from"),
  "env-converter": (options) => (options.action === "convert" && options.from === "json" ? "json" : undefined),
  "query-string": when("direction", "json", "json"),
  "base64-converter": (options) => (options.mode === "decode" && options.alphabet === "standard" ? "base64" : undefined),
  "xml-formatter": always("xml"),
  "svg-to-component": always("svg"),
  "curl-converter": always("curl"),
  "csv-cleaner": always("table"),
  "column-profile": always("table"),
  "pivot-table": always("table"),
  "table-converter": always("table"),
  "table-to-sql": always("table"),
};

/** What a step always makes. */
const MAKES: Record<string, Rule> = {
  "json-formatter": always("json"),
  "json-flattener": always("json"),
  "binary-decoder": always("json"),
  "ndjson-tools": when("mode", "array", "json"),
  "data-converter": (options) => options.to as Shape,
  "env-converter": (options) => (options.action === "convert" && options.to === "json" ? "json" : undefined),
  "base64-converter": (options) => (options.mode === "encode" && options.alphabet === "standard" ? "base64" : undefined),
  "url-encoder": (options) => (options.mode === "encode" && options.scope === "component" ? "percent" : undefined),
  "markdown-converter": when("to", "html", "html"),
  "xml-formatter": (options) => (options.action === "format" || options.action === "minify" ? "xml" : undefined),
  "csv-cleaner": when("show", "table", "csv"),
};

/** Whether text of one shape can also be read as another. */
function reads(wanted: Shape, made: Shape): boolean {
  if (wanted === made) return true;
  if (wanted === "yaml") return made === "json";
  if (wanted === "table") return made === "csv" || made === "tsv";
  if (wanted === "xml") return made === "svg" || made === "html";
  if (wanted === "svg") return made === "xml";
  return false;
}

/** Whether the typed input is plainly not what the first step reads. */
function plainlyNot(wanted: Shape, input: string): boolean {
  const text = input.trim();
  if (!text) return false;
  if (wanted === "json") return !/^[[{"\d\-tfn]/.test(text);
  if (wanted === "base64") return !/^[A-Za-z0-9+/\s]+={0,2}$/.test(text);
  if (wanted === "xml" || wanted === "svg") return !text.startsWith("<");
  if (wanted === "curl") return !/^\$?\s*curl\b/.test(text);
  return false;
}

/** A warning for each step that will not get what it reads, in the order of the steps. */
export function checkFit(steps: Step[], input: string): (string | undefined)[] {
  return steps.map((step, i) => {
    const rule = (rules: Record<string, Rule>, { slug, options }: Step) => {
      const tool = getTool(slug);
      return tool && rules[slug]?.(cleanOptions(tool, options));
    };
    const wanted = rule(READS, step);
    if (!wanted) return;
    if (!i) return plainlyNot(wanted, input) ? `This step reads ${NAMES[wanted]}, and the input does not look like it.` : undefined;
    const made = rule(MAKES, steps[i - 1]);
    if (made && !reads(wanted, made)) return `This step reads ${NAMES[wanted]}, but step ${i} makes ${NAMES[made]}.`;
  });
}
