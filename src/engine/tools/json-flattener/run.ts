import { ToolError, type RunTool } from "../../core/contract";
import { count, textOutput } from "../../core/text";

type Box = Record<string, unknown>;

function flatten(value: unknown, path: string, separator: string, into: Box) {
  const entries = typeof value === "object" && value !== null ? Object.entries(value) : [];
  // An empty list or object stays as it is, or it would disappear.
  if (!entries.length) into[path] = value;
  else for (const [key, inner] of entries) flatten(inner, path ? path + separator + key : key, separator, into);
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
    const flat: Box = Object.create(null);
    flatten(data, "", separator, flat);
    return textOutput(JSON.stringify(flat, null, 2), [count(Object.keys(flat).length, "key")], "json");
  }
  if (typeof data !== "object" || data === null || Array.isArray(data))
    throw new ToolError("invalid_input", "Unflattening needs one object with dotted keys.", { fix: 'Paste an object such as {"a.b": 1}.' });
  return textOutput(JSON.stringify(unflatten(data as Box, separator), null, 2), [count(Object.keys(data).length, "key") + " read"], "json");
};
