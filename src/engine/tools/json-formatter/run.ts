import type { RunTool } from "../../core/contract";
import { parseJson, sortKeys, losesPrecision } from "../../core/json";
import { byteLength, count, textOutput } from "../../core/text";

export const run: RunTool = (inputs, options) => {
  const source = String(inputs.text);
  let value = parseJson(source);
  if (options.sort) value = sortKeys(value);
  const output = JSON.stringify(value, null, options.indent === "tab" ? "\t" : Number(options.indent));
  const facts = [count(output.split("\n").length, "line"), `${byteLength(source).toLocaleString("en")} to ${count(byteLength(output), "byte")}`];
  if (losesPrecision(source)) facts.push("A number is too long to keep exactly");
  return textOutput(output, facts, "json");
};
