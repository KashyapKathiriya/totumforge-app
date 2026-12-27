import { ToolError, type RunTool } from "../../core/contract";
import { readJsonText, writeJsonText, type JsonText } from "../../core/json";
import { count, textOutput } from "../../core/text";

type Box = Record<string, unknown>;

/** The members of an object. Of two equal keys the last counts, as in JSON.parse. */
const members = (node: { map: [string, JsonText][] }) => new Map(node.map.map(([key, child]) => [JSON.parse(key) as string, child]));

/** Values stay as written, so long numbers and the order of keys survive. */
function flatten(node: JsonText, path: string, separator: string, into: Map<string, JsonText>, depth = 0) {
  const entries: [string, JsonText][] =
    typeof node === "string" ? [] : "list" in node ? node.list.map((child, i) => [String(i), child]) : [...members(node)];
  // An empty list or object stays as it is, or it would disappear.
  if (entries.length) for (const [key, child] of entries) flatten(child, depth ? path + separator + key : key, separator, into, depth + 1);
  else if (into.has(path))
    throw new ToolError("invalid_input", `Two values would both be called “${path}”.`, { fix: "Choose another character between keys." });
  else into.set(path, node);
}

const isPosition = (key: string) => /^(0|[1-9]\d{0,5})$/.test(key);

function unflatten(flat: Map<string, JsonText>, separator: string): JsonText {
  if (flat.size === 1 && flat.has("")) return flat.get("")!;
  // Built without a prototype, so that a key such as "__proto__" is only a key.
  const root: Box = Object.create(null);
  const boxes = new Set<object>([root]);
  for (const [path, value] of flat) {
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
  const finish = (value: unknown): JsonText => {
    if (typeof value !== "object" || value === null || !boxes.has(value)) return value as JsonText;
    const entries = Object.entries(value).map(([key, inner]) => [key, finish(inner)] as const);
    const list = entries.every(([key], i) => isPosition(key) && Number(key) === i);
    return list ? { list: entries.map(([, inner]) => inner) } : { map: entries.map(([key, inner]) => [JSON.stringify(key), inner]) };
  };
  return finish(root);
}

/** Whether unflattening gives the same JSON back. A key such as "a.b" or "0" can stand in the way. */
function returns(data: JsonText, flat: Map<string, JsonText>, separator: string) {
  try {
    return writeJsonText(unflatten(flat, separator), "", true) === writeJsonText(data, "", true);
  } catch {
    return false;
  }
}

export const run: RunTool = (inputs, options) => {
  try {
    JSON.parse(String(inputs.json ?? ""));
  } catch (error) {
    throw new ToolError("invalid_input", "This is not valid JSON.", { fix: "Check for a missing quote, comma or bracket.", details: String(error) });
  }
  const data = readJsonText(String(inputs.json));
  const separator = String(options.separator);
  if (options.mode === "flatten") {
    const flat = new Map<string, JsonText>();
    flatten(data, "", separator, flat);
    const map: [string, JsonText][] = [...flat].map(([path, node]) => [JSON.stringify(path), node]);
    const facts = [count(flat.size, "key")];
    if (!returns(data, flat, separator)) facts.push("Unflattening this gives another shape, as some keys look like steps");
    return textOutput(writeJsonText({ map }, "  "), facts, "json");
  }
  if (typeof data === "string" || "list" in data)
    throw new ToolError("invalid_input", "Unflattening needs one object with dotted keys.", { fix: 'Paste an object such as {"a.b": 1}.' });
  const flat = members(data);
  return textOutput(writeJsonText(unflatten(flat, separator), "  "), [count(flat.size, "key") + " read"], "json");
};
