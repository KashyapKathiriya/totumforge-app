import { ToolError, type RunTool } from "../../core/contract";
import { readJsonText, writeJsonText, type JsonText } from "../../core/json";
import { count, textOutput } from "../../core/text";

type Box = Record<string, unknown>;

/** Values stay as written, so long numbers and the order of keys survive. */
function flatten(node: JsonText, path: string, separator: string, into: [string, JsonText][]) {
  const entries: [string, JsonText][] =
    typeof node === "string"
      ? []
      : "list" in node
        ? node.list.map((child, i) => [String(i), child])
        : node.map.map(([key, child]) => [JSON.parse(key) as string, child]);
  // An empty list or object stays as it is, or it would disappear.
  if (!entries.length) into.push([path, node]);
  else for (const [key, child] of entries) flatten(child, path ? path + separator + key : key, separator, into);
}

const isPosition = (key: string) => /^(0|[1-9]\d{0,5})$/.test(key);

function unflatten(flat: Box, separator: string): unknown {
  if (Object.keys(flat).length === 1 && "" in flat) return flat[""];
  // Built without a prototype, so that a key such as "__proto__" is only a key.
  const root: Box = Object.create(null);
  const boxes = new Set<object>([root]);
  for (const [path, value] of Object.entries(flat)) {
    const keys = path.split(separator);
    let at = root;
    keys.forEach((key, i) => {
      const last = i === keys.length - 1;
      if (last ? key in at : key in at && !boxes.has(at[key] as object))
        throw new ToolError("invalid_input", `“${path}” clashes with another key.`, { fix: "A key cannot hold both a value and more keys." });
      if (last) at[key] = value;
      else {
        if (!(key in at)) boxes.add((at[key] = Object.create(null) as Box));
        at = at[key] as Box;
      }
    });
  }
  /** An object whose keys count up from zero was a list. */
  const finish = (value: unknown): unknown => {
    if (typeof value !== "object" || value === null || !boxes.has(value)) return value;
    const entries = Object.entries(value).map(([key, inner]) => [key, finish(inner)] as const);
    const list = entries.every(([key], i) => isPosition(key) && Number(key) === i);
    return list ? entries.map(([, inner]) => inner) : Object.fromEntries(entries);
  };
  return finish(root);
}

export const run: RunTool = (inputs, options) => {
  let data: unknown;
  try {
    data = JSON.parse(String(inputs.json ?? ""));
  } catch (error) {
    throw new ToolError("invalid_input", "This is not valid JSON.", { fix: "Check for a missing quote, comma or bracket.", details: String(error) });
  }
  const separator = String(options.separator);
  if (options.mode === "flatten") {
    const found: [string, JsonText][] = [];
    flatten(readJsonText(String(inputs.json)), "", separator, found);
    const flat = new Map(found);
    const map: [string, JsonText][] = [...flat].map(([path, node]) => [JSON.stringify(path), node]);
    return textOutput(writeJsonText({ map }, "  "), [count(flat.size, "key")], "json");
  }
  if (typeof data !== "object" || data === null || Array.isArray(data))
    throw new ToolError("invalid_input", "Unflattening needs one object with dotted keys.", { fix: 'Paste an object such as {"a.b": 1}.' });
  return textOutput(JSON.stringify(unflatten(data as Box, separator), null, 2), [count(Object.keys(data).length, "key") + " read"], "json");
};
