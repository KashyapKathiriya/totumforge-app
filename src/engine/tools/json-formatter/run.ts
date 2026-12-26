import type { RunTool } from "../../core/contract";
import { parseJson, readJsonText, writeJsonText } from "../../core/json";
import { byteLength, count, textOutput } from "../../core/text";

export const run: RunTool = (inputs, options) => {
  const source = String(inputs.text);
  parseJson(source);
  // Laid out from the text itself: parsing to objects would reorder keys and round long numbers.
  const indent = options.indent === "tab" ? "\t" : " ".repeat(Number(options.indent));
  const output = writeJsonText(readJsonText(source), indent, Boolean(options.sort));
  const facts = [count(output.split("\n").length, "line"), `${byteLength(source).toLocaleString("en")} to ${count(byteLength(output), "byte")}`];
  return textOutput(output, facts, "json");
};
