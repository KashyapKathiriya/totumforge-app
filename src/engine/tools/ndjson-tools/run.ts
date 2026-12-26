import { ToolError, type RunTool } from "../../core/contract";
import { readJsonText, writeJsonText, type JsonText } from "../../core/json";
import { count, textOutput } from "../../core/text";

/** A record as parsed, for filtering, and as written, for output. */
type Entry = { value: unknown; written: JsonText };

function read(text: string): Entry[] {
  if (text.trimStart().startsWith("[")) {
    try {
      const values = JSON.parse(text) as unknown[];
      const written = (readJsonText(text) as { list: JsonText[] }).list;
      return values.map((value, i) => ({ value, written: written[i] }));
    } catch {
      // It may be lines that each hold a list.
    }
  }
  return text.split("\n").flatMap((line, i) => {
    if (!line.trim()) return [];
    try {
      return [{ value: JSON.parse(line) as unknown, written: readJsonText(line) }];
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
    records = records.filter(({ value: record }) => {
      if (typeof record !== "object" || record === null || !Object.hasOwn(record, key.trim())) return false;
      const value = (record as Record<string, unknown>)[key.trim()];
      return !rest.length || (typeof value === "string" ? value : JSON.stringify(value)) === wanted;
    });
  }
  const facts = [count(records.length, "record")];
  if (records.length < total) facts.push(`${total - records.length} left out`);
  const written = records.map((record) => record.written);
  if (options.mode === "array") return textOutput(writeJsonText({ list: written }, "  "), facts, "json");
  return textOutput(written.map((record) => writeJsonText(record, "")).join("\n"), facts);
};
