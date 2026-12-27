import { isScalar, parseDocument, YAMLParseError } from "yaml";
import { ToolError, type RunTool } from "../../core/contract";
import { isEngineFile } from "../../core/files";
import { count, textOutput } from "../../core/text";
import { describeSpec, type Node } from "./describe";

const MAX = 5 * 1024 * 1024;

export const run: RunTool = async (inputs) => {
  const input = inputs.spec;
  const tooLarge = () => new ToolError("too_large", "This spec is over 5 MB.", { fix: "Split it, or remove parts you do not need." });
  if (isEngineFile(input) && input.blob.size > MAX) throw tooLarge();
  const source = isEngineFile(input) ? await input.blob.text() : String(input ?? "");
  if (source.length > MAX) throw tooLarge();
  if (!source.trim()) throw new ToolError("invalid_input", "There is no spec to read.", { fix: "Paste or open an OpenAPI file in JSON or YAML." });
  let spec: unknown;
  try {
    const document = parseDocument(source.replace(/^\uFEFF/, ""));
    if (document.errors.length) throw document.errors[0];
    // Without quotes these are numbers in YAML, and "1.10" would turn into 1.1.
    for (const path of [["openapi"], ["swagger"], ["info", "version"]]) {
      const node = document.hasIn(path) ? document.getIn(path, true) : undefined;
      if (isScalar(node) && typeof node.value === "number" && node.source) node.value = node.source;
    }
    spec = document.toJS({ maxAliasCount: 100 });
  } catch (error) {
    const at = error instanceof YAMLParseError ? error.linePos?.[0] : undefined;
    throw new ToolError("invalid_input", `This is not valid JSON or YAML${at ? `, at line ${at.line}` : ""}.`, {
      fix: "Check the brackets and the indentation.",
      at: at && { line: at.line, column: at.col },
      details: error instanceof Error ? error.message : undefined,
    });
  }
  const root = spec as Node;
  if (!root || typeof root !== "object" || !(typeof root.openapi === "string" || root.swagger !== undefined))
    throw new ToolError("invalid_input", "This is not an OpenAPI or Swagger file.", { fix: "It should start with openapi: 3 or swagger: 2." });
  const described = describeSpec(root);
  return textOutput(JSON.stringify(described), [count(described.operations.length, "operation")], "json");
};
