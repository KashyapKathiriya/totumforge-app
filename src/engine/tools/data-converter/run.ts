import { ToolError, type RunTool } from "../../core/contract";
import { isEngineFile } from "../../core/files";
import { count, textOutput } from "../../core/text";
import { detect, read, type Format } from "../../core/data/read";
import { bad, huge, type Losses } from "../../core/data/value";
import { write } from "../../core/data/write";

const MOST_BYTES = 5 * 1024 * 1024;

export const run: RunTool = async (inputs, options) => {
  const input = inputs.data ?? "";
  let text: string;
  let extension = "";
  if (isEngineFile(input)) {
    if (input.blob.size > MOST_BYTES) throw huge();
    text = await input.blob.text();
    extension = input.name.split(".").pop()!.toLowerCase();
  } else text = String(input);
  if (text.length > MOST_BYTES) throw huge();
  text = text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  if (!text.trim()) throw bad("There is no data to convert.", "Paste JSON, YAML, TOML, CSV, TSV, XML or INI.");
  if (text.includes("\0"))
    throw new ToolError("unsupported_format", "This is not a text file.", { fix: "Choose a JSON, YAML, TOML, CSV, TSV, XML or INI file." });

  const named: Record<string, Format> = { json: "json", yaml: "yaml", yml: "yaml", toml: "toml", csv: "csv", tsv: "tsv", xml: "xml", ini: "ini" };
  const chosen = options.from === "auto" ? undefined : (options.from as Format);
  const from = chosen ?? (Object.hasOwn(named, extension) ? named[extension] : detect(text));
  const to = options.to as Format;
  const losses: Losses = new Set();
  const value = read(text, from, { types: Boolean(options.types) }, losses);
  if (!chosen && from === "yaml" && (value === null || typeof value !== "object"))
    throw bad("The format could not be told from this text.", "Choose it under “From”.");
  const result = write(value, to, Number(options.indent), losses);
  const facts = [`${from.toUpperCase()} to ${to.toUpperCase()}`, ...losses];
  if (Array.isArray(value)) facts.push(count(value.length, "item"));
  return textOutput(result, facts, to === "json" ? "json" : "plain");
};
