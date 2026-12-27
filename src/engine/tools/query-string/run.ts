import { ToolError, type RunTool } from "../../core/contract";
import { count, textOutput } from "../../core/text";

const LONGEST = 1_000_000;
const DEEPEST = 32;
const MOST = 10_000;

/** A group of named values while the query is being read. */
interface Group {
  [key: string]: Tree;
}
type Tree = string | Tree[] | Group;

const emptyGroup = () => Object.create(null) as Group;
const isGroup = (value: unknown): value is Group => typeof value === "object" && value !== null && !Array.isArray(value);

// Reads "+" as a space and leaves a broken % sequence as it is.
const decode = (text: string) => new URLSearchParams(`k=${text}`).get("k") ?? "";

const clash = (name: string) =>
  new ToolError("invalid_input", `“${name.slice(0, 40)}” is used both as a single value and as a group.`, {
    fix: "Give each name one shape, such as a=1&a=2 or a[x]=1, not a=1&a[x]=2.",
  });

/** "a[b][]" gives ["a", "b", ""]. A name with unmatched brackets stays whole. */
function path(name: string): string[] {
  const match = /^([^[\]]+)((?:\[[^[\]]*\])+)$/.exec(name);
  if (!match) return [name];
  return [match[1], ...[...match[2].matchAll(/\[([^[\]]*)\]/g)].map((m) => m[1])];
}

function put(root: Group, keys: string[], value: string | string[], name: string) {
  let group = root;
  for (let i = 0; i < keys.length; i++) {
    const key = keys[i] === "" && i > 0 ? String(Object.keys(group).length) : keys[i];
    const old = group[key];
    if (i === keys.length - 1) {
      if (old === undefined) group[key] = value;
      else if (isGroup(old)) throw clash(name);
      else group[key] = ([] as Tree[]).concat(old, value);
      return;
    }
    if (old === undefined) group[key] = emptyGroup();
    else if (!isGroup(old)) throw clash(name);
    group = group[key] as Group;
  }
}

/** A group whose names are all numbers was a list. */
function settle(value: Tree, types: boolean): unknown {
  if (Array.isArray(value)) return value.map((item) => settle(item, types));
  if (!isGroup(value)) return types ? typed(value) : value;
  const keys = Object.keys(value);
  if (keys.length && keys.every((key) => /^(0|[1-9]\d*)$/.test(key)))
    return keys.sort((a, b) => Number(a) - Number(b)).map((key) => settle(value[key], types));
  const out = Object.create(null) as Record<string, unknown>;
  for (const key of keys) out[key] = settle(value[key], types);
  return out;
}

function typed(text: string): unknown {
  if (text === "true" || text === "false") return text === "true";
  if (text === "null") return null;
  // Only numbers that survive the round trip, so that "007" and long ids stay text.
  return Number.isFinite(Number(text)) && String(Number(text)) === text ? Number(text) : text;
}

function parse(text: string, arrays: string, types: boolean) {
  let query = text;
  // Cuts off the address before the query.
  const address = /^[a-z][a-z\d+.-]*:\/\/[^?#]*\?/i.exec(query) ?? /^[^=&#]*\?/.exec(query);
  if (address) query = query.slice(address[0].length);
  else if (/^[a-z][a-z\d+.-]*:\/\//i.test(query))
    throw new ToolError("invalid_input", "This link has no query string.", { fix: "Paste a link with a “?” part, or only the part after it." });
  const pairs = query.split("#")[0].split("&").filter(Boolean);
  if (!pairs.length) throw new ToolError("invalid_input", "There are no parameters here.", { fix: "Paste something like name=value&page=2." });
  if (pairs.length > MOST)
    throw new ToolError("too_large", `There are more than ${MOST.toLocaleString("en")} parameters.`, { fix: "Split the query into smaller parts." });
  const root = emptyGroup();
  for (const pair of pairs) {
    const at = pair.indexOf("=");
    const name = decode(at < 0 ? pair : pair.slice(0, at));
    const raw = at < 0 ? "" : pair.slice(at + 1);
    const keys = path(name);
    if (keys.length > DEEPEST)
      throw new ToolError("too_large", "A name is nested too deeply.", { fix: `Use at most ${DEEPEST - 1} pairs of brackets.` });
    const value = arrays === "comma" && raw.includes(",") ? raw.split(",").map(decode) : decode(raw);
    put(root, keys, value, name);
  }
  return textOutput(JSON.stringify(settle(root, types), null, 2), [count(pairs.length, "parameter")], "json");
}

function build(text: string, arrays: string, space: string, encodeBrackets: boolean) {
  let data: unknown;
  try {
    data = JSON.parse(text);
    // Every value ends up as text, so a long id is quoted first to keep all its digits.
    data = JSON.parse(text.replace(/"(?:\\.|[^"\\])*"|-?\d[\d.eE+-]*/g, (part) => (/^-?\d{16,}$/.test(part) ? `"${part}"` : part)));
  } catch (error) {
    throw new ToolError("invalid_input", "This is not valid JSON.", {
      fix: "Check for missing quotes or trailing commas.",
      details: error instanceof Error ? error.message : undefined,
    });
  }
  if (!isGroup(data))
    throw new ToolError("invalid_input", "The JSON must be an object with names.", { fix: 'Wrap it in an object, such as {"items": [1, 2]}.' });

  const encode = (part: string) => {
    const coded = encodeURIComponent(part.toWellFormed());
    return space === "plus" ? coded.replace(/%20/g, "+") : coded;
  };
  const open = encodeBrackets ? "%5B" : "[";
  const close = encodeBrackets ? "%5D" : "]";
  const pairs: string[] = [];
  let left = 0;
  const add = (name: string, value: string) => {
    if (pairs.length >= MOST)
      throw new ToolError("too_large", `This makes more than ${MOST.toLocaleString("en")} parameters.`, { fix: "Use less data." });
    pairs.push(`${name}=${value}`);
  };
  const scalar = (value: unknown) => (value === null ? "" : encode(String(value)));

  const walk = (name: string, value: unknown, depth: number) => {
    if (depth > DEEPEST) throw new ToolError("too_large", "The JSON is nested too deeply.", { fix: `Use at most ${DEEPEST} levels.` });
    if (Array.isArray(value)) {
      if (!value.length) left++;
      const flat = value.every((item) => typeof item !== "object" || item === null);
      if (flat && arrays === "comma" && value.length) add(name, value.map(scalar).join(","));
      else if (flat && arrays === "repeat") value.forEach((item) => add(name, scalar(item)));
      else if (flat && arrays === "brackets") value.forEach((item) => add(`${name}${open}${close}`, scalar(item)));
      // Numbers keep the items of a list of objects apart.
      else value.forEach((item, i) => walk(`${name}${open}${i}${close}`, item, depth + 1));
    } else if (isGroup(value)) {
      const entries = Object.entries(value);
      if (!entries.length) left++;
      for (const [key, item] of entries) walk(`${name}${open}${encode(key)}${close}`, item, depth + 1);
    } else add(name, scalar(value));
  };
  for (const [key, value] of Object.entries(data)) walk(encode(key), value, 1);

  const facts = [count(pairs.length, "parameter")];
  if (left) facts.push(`${count(left, "empty value")} left out`);
  return { ...textOutput(pairs.join("&"), facts), wrap: true };
}

export const run: RunTool = (inputs, options) => {
  const text = String(inputs.text ?? "").trim();
  if (!text) throw new ToolError("invalid_input", "There is nothing to convert.", { fix: "Paste a query string, a link or a JSON object." });
  if (text.length > LONGEST) throw new ToolError("too_large", "This is too long.", { fix: "Use at most one million characters." });
  const toQuery = options.direction === "query" || (options.direction === "auto" && /^[{[]/.test(text));
  return toQuery
    ? build(text, String(options.arrays), String(options.space), Boolean(options.encode))
    : parse(text, String(options.arrays), Boolean(options.types));
};
