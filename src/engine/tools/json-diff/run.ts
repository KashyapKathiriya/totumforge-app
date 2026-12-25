import { ToolError, type RunTool } from "../../core/contract";
import { count, textOutput } from "../../core/text";

type Operation = { op: "add" | "remove" | "replace"; path: string; value?: unknown };

function read(value: unknown, name: string): unknown {
  try {
    return JSON.parse(String(value ?? ""));
  } catch (error) {
    throw new ToolError("invalid_input", `The ${name} text is not valid JSON.`, {
      fix: "Check for a missing quote, comma or bracket.",
      details: error instanceof Error ? error.message : String(error),
    });
  }
}
const step = (path: string, key: string) => `${path}/${key.replaceAll("~", "~0").replaceAll("/", "~1")}`;
const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);

/** Writes the JSON Patch that turns one value into the other. Key order does not matter. */
function compare(a: unknown, b: unknown, path: string, found: Operation[]) {
  if (Array.isArray(a) && Array.isArray(b)) {
    const shared = Math.min(a.length, b.length);
    for (let i = 0; i < shared; i++) compare(a[i], b[i], step(path, String(i)), found);
    // From the end, so that earlier positions stay where they are.
    for (let i = a.length - 1; i >= shared; i--) found.push({ op: "remove", path: step(path, String(i)) });
    for (let i = shared; i < b.length; i++) found.push({ op: "add", path: step(path, "-"), value: b[i] });
  } else if (isObject(a) && isObject(b)) {
    for (const key of Object.keys(a))
      if (Object.hasOwn(b, key)) compare(a[key], b[key], step(path, key), found);
      else found.push({ op: "remove", path: step(path, key) });
    for (const key of Object.keys(b)) if (!Object.hasOwn(a, key)) found.push({ op: "add", path: step(path, key), value: b[key] });
  } else if (a !== b) found.push({ op: "replace", path, value: b });
}

export const run: RunTool = (inputs) => {
  const found: Operation[] = [];
  compare(read(inputs.before, "first"), read(inputs.after, "second"), "", found);
  const facts = found.length ? [count(found.length, "change")] : ["The two are the same"];
  return textOutput(JSON.stringify(found, null, 2), facts, "json");
};
