import { search } from "jmespath";
import { query } from "json-p3";
import { ToolError, type RunTool } from "../../core/contract";
import { losesPrecision, parseJson } from "../../core/json";
import { count, textOutput } from "../../core/text";

const LONGEST = 2_000_000;
const MOST = 20_000;

const failed = (language: string, error: unknown) =>
  new ToolError("invalid_input", `This is not a ${language} expression that can run.`, {
    fix:
      language === "JSONPath"
        ? "Start with $ and write steps such as $.items[0].name or $.items[?@.price > 10]."
        : "Write steps such as items[0].name or items[?price > `10`].name.",
    details: error instanceof Error ? error.message : String(error),
  });

export const run: RunTool = (inputs, options) => {
  const source = String(inputs.json ?? "");
  if (source.length > LONGEST)
    throw new ToolError("too_large", "The JSON is longer than 2 million characters.", { fix: "Paste a smaller part of it." });
  const jmes = options.language === "jmespath";
  const language = jmes ? "JMESPath" : "JSONPath";
  const expression = String((jmes ? inputs.jmespath : inputs.path) ?? "").trim();
  if (!expression) throw new ToolError("invalid_input", `There is no ${language} expression.`, { fix: "Type one in the expression box." });
  const data = parseJson(source);
  const rounded = losesPrecision(source) ? ["A number is too long to keep exactly"] : [];

  if (jmes) {
    let result: unknown;
    try {
      result = search(data, expression);
    } catch (error) {
      throw failed(language, error);
    }
    const facts = [result === null ? "No match" : Array.isArray(result) ? count(result.length, "match", "matches") : "1 value"];
    return textOutput(JSON.stringify(result ?? null, null, 2), [...facts, ...rounded], "json");
  }

  let nodes;
  try {
    nodes = query(expression, data);
  } catch (error) {
    throw failed(language, error);
  }
  if (nodes.length > MOST)
    throw new ToolError("too_large", `The path matches ${count(nodes.length, "value")}, too many to show.`, { fix: "Narrow the path." });
  const result =
    options.show === "paths"
      ? nodes.map((node) => node.normalizedPath())
      : options.show === "both"
        ? nodes.map((node) => ({ path: node.normalizedPath(), value: node.value }))
        : nodes.map((node) => node.value);
  return textOutput(JSON.stringify(result, null, 2), [count(nodes.length, "match", "matches"), ...rounded], "json");
};
