import { ToolError, type RunTool } from "../../core/contract";
import { losesPrecision, readJsonText, writeJsonText, type JsonText } from "../../core/json";
import { count, textOutput } from "../../core/text";

type Operation = { op: "add" | "remove" | "replace"; path: string; value?: JsonText };

/** Keeps every value as written, so that two long ids that differ in the last digit stay different. */
function read(value: unknown, name: string): JsonText {
  const source = String(value ?? "");
  try {
    JSON.parse(source);
  } catch (error) {
    throw new ToolError("invalid_input", `The ${name} text is not valid JSON.`, {
      fix: "Check for a missing quote, comma or bracket.",
      details: error instanceof Error ? error.message : String(error),
    });
  }
  return readJsonText(source);
}
const step = (path: string, key: string) => `${path}/${key.replaceAll("~", "~0").replaceAll("/", "~1")}`;
const isList = (node: JsonText): node is { list: JsonText[] } => typeof node !== "string" && "list" in node;
const isMap = (node: JsonText): node is { map: [string, JsonText][] } => typeof node !== "string" && "map" in node;
const members = (node: { map: [string, JsonText][] }) => new Map(node.map.map(([key, child]) => [JSON.parse(key) as string, child]));
/** "1.0" and "1" are one number, and two ways to write a letter are one string. */
function meaning(token: string) {
  const value = JSON.parse(token) as unknown;
  if (typeof value === "number") return losesPrecision(token) || !Number.isFinite(value) ? token : String(value);
  return JSON.stringify(value);
}

/** Writes the JSON Patch that turns one value into the other. Key order does not matter. */
function compare(a: JsonText, b: JsonText, path: string, found: Operation[]) {
  if (isList(a) && isList(b)) {
    const shared = Math.min(a.list.length, b.list.length);
    for (let i = 0; i < shared; i++) compare(a.list[i], b.list[i], step(path, String(i)), found);
    // From the end, so that earlier positions stay where they are.
    for (let i = a.list.length - 1; i >= shared; i--) found.push({ op: "remove", path: step(path, String(i)) });
    for (let i = shared; i < b.list.length; i++) found.push({ op: "add", path: step(path, "-"), value: b.list[i] });
  } else if (isMap(a) && isMap(b)) {
    const [before, after] = [members(a), members(b)];
    for (const [key, child] of before)
      if (after.has(key)) compare(child, after.get(key)!, step(path, key), found);
      else found.push({ op: "remove", path: step(path, key) });
    for (const [key, child] of after) if (!before.has(key)) found.push({ op: "add", path: step(path, key), value: child });
  } else if (typeof a !== "string" || typeof b !== "string" || meaning(a) !== meaning(b)) found.push({ op: "replace", path, value: b });
}

export const run: RunTool = (inputs) => {
  const found: Operation[] = [];
  compare(read(inputs.before, "first"), read(inputs.after, "second"), "", found);
  const facts = found.length ? [count(found.length, "change")] : ["The two are the same"];
  const list = found.map(
    ({ op, path, value }): JsonText => ({
      map: [
        ['"op"', JSON.stringify(op)],
        ['"path"', JSON.stringify(path)],
        ...(value === undefined ? [] : [['"value"', value] as [string, JsonText]]),
      ],
    }),
  );
  return textOutput(writeJsonText({ list }, "  "), facts, "json");
};
