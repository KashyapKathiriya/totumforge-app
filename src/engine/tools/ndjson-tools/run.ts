import { ToolError, type RunTool } from "../../core/contract";
import { count, textOutput } from "../../core/text";

function read(text: string): unknown[] {
  if (text.trimStart().startsWith("[")) {
    try {
      return JSON.parse(text) as unknown[];
    } catch {
      // It may be lines that each hold a list.
    }
  }
  return text.split("\n").flatMap((line, i) => {
    if (!line.trim()) return [];
    try {
      return [JSON.parse(line) as unknown];
    } catch (error) {
      throw new ToolError("invalid_input", `Line ${i + 1} is not valid JSON.`, {
        at: { line: i + 1, column: 1 },
        fix: "Put one complete record on each line.",
        details: String(error),
      });
    }
  });
}

export const run: RunTool = (inputs, options) => {
  let records = read(String(inputs.text ?? ""));
  const total = records.length;
  const [key, ...rest] = String(options.key).split("=");
  if (key.trim()) {
    const wanted = rest.join("=").trim();
    records = records.filter((record) => {
      if (typeof record !== "object" || record === null || !Object.hasOwn(record, key.trim())) return false;
      const value = (record as Record<string, unknown>)[key.trim()];
      return !rest.length || (typeof value === "string" ? value : JSON.stringify(value)) === wanted;
    });
  }
  const facts = [count(records.length, "record")];
  if (records.length < total) facts.push(`${total - records.length} left out`);
  if (options.mode === "array") return textOutput(JSON.stringify(records, null, 2), facts, "json");
  return textOutput(records.map((record) => JSON.stringify(record)).join("\n"), facts);
};
