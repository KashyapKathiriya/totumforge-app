import { ToolError } from "../../core/contract";

export interface Token {
  path: string[];
  value: string;
  type?: string;
}

/** Tailwind 4 names on the left, the older config keys on the right. */
const GROUPS: [string, string][] = [
  ["color", "colors"],
  ["spacing", "spacing"],
  ["font-weight", "fontWeight"],
  ["font", "fontFamily"],
  ["text", "fontSize"],
  ["radius", "borderRadius"],
  ["shadow", "boxShadow"],
  ["breakpoint", "screens"],
  ["leading", "lineHeight"],
  ["tracking", "letterSpacing"],
];
const MOST = 5000;
const bad = (message: string, fix: string) => new ToolError("invalid_input", message, { fix });
const group = (key: string) => GROUPS.find(([v4, v3]) => key === v4 || key === v3);

/** Custom property names from a token's path, in the spelling Tailwind 4 reads. */
export const cssName = (path: string[]) =>
  [group(path[0])?.[0] ?? path[0], ...path.slice(1)]
    .filter((part) => part !== "DEFAULT")
    .join("-")
    .replace(/([a-z\d])([A-Z])/g, "$1-$2")
    .toLowerCase()
    .replace(/[^\w-]+/g, "-");

function fromCss(text: string): Token[] {
  const clean = text.replace(/\/\*[\s\S]*?\*\//g, "");
  const found = new Map<string, Token>();
  for (const match of clean.matchAll(/(?<![\w-])--([\w-]+)\s*:\s*((?:"[^"\n]*"|'[^'\n]*'|[^;{}"'])+)/g)) {
    const [, name, value] = match;
    const known = GROUPS.find(([v4]) => name.startsWith(`${v4}-`));
    const path = known ? [known[0], name.slice(known[0].length + 1)] : [name];
    // The first definition wins, which is usually the light theme on :root.
    if (!found.has(name)) found.set(name, { path, value: value.trim() });
  }
  // Names change spelling on the way out, so the references to them have to follow.
  const tokens = [...found.values()];
  for (const token of tokens)
    token.value = token.value.replace(/var\(\s*--([\w-]+)/g, (whole, name: string) => {
      const target = found.get(name);
      return target ? `var(--${cssName(target.path)}` : whole;
    });
  return tokens;
}

/** One shadow as CSS writes it, or null when the value is something else. */
function shadow(value: unknown): string | null {
  if (!value || typeof value !== "object" || !("offsetX" in value && "offsetY" in value)) return null;
  const { inset, offsetX, offsetY, blur, spread, color } = value as Record<string, unknown>;
  const size = (part: unknown) => {
    // A part may point at another token, as in {color.ink}.
    if (typeof part === "string") return toVar(part);
    if (!part || typeof part !== "object") return part;
    const { value, unit } = part as { value?: unknown; unit?: unknown };
    return `${value}${unit}`;
  };
  if (color && typeof color === "object") return null;
  return [inset === true ? "inset" : "", ...[offsetX, offsetY, blur, spread, color].map(size)].filter((part) => part !== undefined && part !== "").join(" ");
}

function fromJson(text: string): Token[] {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw bad("This is not valid JSON.", "Check for a missing comma or quote. A JavaScript config file must be turned into JSON first.");
  }
  const tokens: Token[] = [];
  const walk = (node: unknown, path: string[], type?: string) => {
    if (tokens.length > MOST || path.length > 20)
      throw new ToolError("too_large", "There are too many tokens.", { fix: "Convert one group at a time." });
    if (node && typeof node === "object" && !Array.isArray(node)) {
      const record = node as Record<string, unknown>;
      const own = (record.$type ?? type) as string | undefined;
      const value = record.$value ?? record.value;
      if (value !== undefined && path.length) return add(value, path, (record.$type ?? record.type ?? type) as string | undefined);
      for (const [key, child] of Object.entries(record)) if (!key.startsWith("$")) walk(child, [...path, key], own);
    } else if (path.length) add(node, path, type);
  };
  const add = (value: unknown, path: string[], type?: string) => {
    if (value === null) return;
    let written: string;
    const shadows = (Array.isArray(value) ? value : [value]).map(shadow);
    if (shadows.length && shadows.every((one) => one !== null)) written = shadows.join(", ");
    else if (type === "cubicBezier" && Array.isArray(value) && value.length === 4) written = `cubic-bezier(${value.join(", ")})`;
    else if (Array.isArray(value) && value.some((v) => v && typeof v === "object"))
      throw bad(`The value of ${path.join(".")} is a list this tool cannot write as CSS.`, "Write it as one CSS value in quotes.");
    else if (Array.isArray(value)) written = value.map((v) => (typeof v === "string" && /\s/.test(v) ? `"${v}"` : String(v))).join(", ");
    else if (typeof value === "object") {
      const parts = value as Record<string, unknown>;
      // A dimension written as { value, unit }.
      if ("unit" in parts && "value" in parts) written = `${parts.value}${parts.unit}`;
      else {
        for (const [key, part] of Object.entries(parts)) walk(part, [...path, key]);
        return;
      }
    } else written = String(value);
    if (/[;{}]/.test(written.replace(/^\{[\w.-]+\}$/, "")))
      throw bad(`The value of ${path.join(".")} holds ; or braces.`, "Use one plain CSS value for each token.");
    tokens.push({ path, value: written, type });
  };
  walk(data, []);
  return tokens;
}

export function readTokens(text: string): Token[] {
  const trimmed = text.trim();
  const tokens = trimmed.startsWith("{") ? fromJson(trimmed) : fromCss(trimmed);
  if (!tokens.length) throw bad("No tokens were found.", "Paste CSS with --name: value lines, or a JSON object of tokens.");
  if (tokens.length > MOST) throw new ToolError("too_large", "There are too many tokens.", { fix: "Convert one group at a time." });
  return tokens;
}

const toVar = (value: string) => value.replace(/\{([\w.-]+)\}/g, (_, path: string) => `var(--${cssName(path.split("."))})`);

export const writeCss = (tokens: Token[], selector: string) =>
  `${selector} {\n${tokens.map((t) => `  --${cssName(t.path)}: ${toVar(t.value)};`).join("\n")}\n}`;

function guess(value: string): string | undefined {
  if (/^(#[\da-f]{3,8}|(rgb|hsl|oklch|oklab|lab|lch|hwb)a?\(.*\))$/i.test(value)) return "color";
  if (/^-?[\d.]+(px|rem)$/.test(value)) return "dimension";
  if (/^-?[\d.]+m?s$/.test(value)) return "duration";
  if (/^-?[\d.]+$/.test(value)) return "number";
  return undefined;
}

type Tree = { [key: string]: Tree | unknown };
function nest(entries: [string[], unknown][]) {
  const root: Tree = Object.create(null);
  for (const [path, value] of entries) {
    let node = root;
    for (const [i, key] of path.entries()) {
      if (i === path.length - 1) {
        const there = node[key];
        if (there && typeof there === "object" && !("$value" in there)) (there as Tree).DEFAULT = value;
        else node[key] = value;
      } else {
        const there = node[key];
        if (!there || typeof there !== "object" || "$value" in there) node[key] = there === undefined ? Object.create(null) : { DEFAULT: there };
        node = node[key] as Tree;
      }
    }
  }
  return root;
}

export function writeJson(tokens: Token[]) {
  const byName = new Map(tokens.map((t) => [cssName(t.path), t.path.join(".")]));
  const entries = tokens.map((token): [string[], unknown] => {
    const alias = /^var\(--([\w-]+)\)$/.exec(token.value);
    const value = alias && byName.has(alias[1]) ? `{${byName.get(alias[1])}}` : token.value;
    const type = token.type ?? guess(token.value);
    return [token.path, { $value: value, ...(type ? { $type: type } : {}) }];
  });
  return JSON.stringify(nest(entries), null, 2);
}

/** A theme for tailwind.config.js. Tokens in no known group are returned apart. */
export function writeConfig(tokens: Token[]) {
  const left: Token[] = [];
  const entries: [string[], unknown][] = [];
  for (const token of tokens) {
    const known = group(token.path[0]);
    if (!known || token.path.length < 2) left.push(token);
    else {
      // Color shades nest: blue-500 becomes blue: { 500 }.
      const rest = token.path.slice(1);
      const path = known[1] === "colors" && rest.length === 1 ? rest[0].split(/-(?=\d+$)/) : rest;
      entries.push([[known[1], ...path], toVar(token.value)]);
    }
  }
  const text = `module.exports = {\n  theme: {\n    extend: ${JSON.stringify(nest(entries), null, 2).replace(/\n/g, "\n    ")},\n  },\n};`;
  return { text, left };
}
