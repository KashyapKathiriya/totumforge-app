const ESCAPES: Record<string, string> = {
  d: "a digit",
  D: "anything but a digit",
  w: "a letter, digit or underscore",
  W: "anything but a letter, digit or underscore",
  s: "a space or line break",
  S: "anything but a space or line break",
  b: "the edge of a word",
  B: "a place that is not the edge of a word",
  n: "a line break",
  r: "a carriage return",
  t: "a tab",
  f: "a form feed",
  v: "a vertical tab",
  0: "a null character",
};
const GROUPS: [RegExp, (name: string) => string][] = [
  [/^\(\?<([^>=!][^>]*)>/, (name) => `group “${name}”, which contains`],
  [/^\(\?:/, () => "together, without a group"],
  [/^\(\?=/, () => "only if this comes next"],
  [/^\(\?!/, () => "only if this does not come next"],
  [/^\(\?<=/, () => "only if this came before"],
  [/^\(\?<!/, () => "only if this did not come before"],
  [/^\(\?[a-z-]+:/, () => "with other flags"],
];
// A set, an escape, or any single character, in that order.
const ATOM = /^(?:\[(?:\\[\s\S]|[^\]\\])*\]|\\(?:u\{[^}]*\}|u[\da-fA-F]{4}|x[\da-fA-F]{2}|[pP]\{[^}]*\}|k<[^>]*>|c[A-Za-z]|\d+|[\s\S])|[\s\S])/u;
const REPEAT = /^(?:[*+?]|\{\d+(?:,\d*)?\})\??/;

function times(source: string): string {
  const lazy = source.length > 1 && source.endsWith("?");
  const [, low, comma, high] = /^\{(\d+)(,?)(\d*)\}/.exec(source) ?? [];
  const amount = low
    ? !comma
      ? `exactly ${low} times`
      : high
        ? `${low} to ${high} times`
        : `${low} times or more`
    : { "*": "any number of times, or not at all", "+": "once or more", "?": "once or not at all" }[source[0]]!;
  return `${amount}${lazy ? ", as few as possible" : ""}`;
}

function describe(atom: string, dotAll: boolean): string {
  if (atom === ".") return dotAll ? "any character" : "any character but a line break";
  if (atom === "^") return "the start";
  if (atom === "$") return "the end";
  if (atom === "|") return "or";
  if (atom === "[^]") return "any character, even a line break";
  if (atom === "[]") return "nothing, so it never matches";
  if (atom.startsWith("[^")) return `anything but one of ${atom.slice(2, -1)}`;
  if (atom.startsWith("[")) return `one of ${atom.slice(1, -1)}`;
  if (atom.startsWith("\\")) {
    const code = atom.slice(1);
    if (/^[1-9]/.test(code)) return `the same text as group ${code}`;
    if (code.startsWith("k<")) return `the same text as group “${code.slice(2, -1)}”`;
    if (/^[pP]\{/.test(code)) return `${code[0] === "P" ? "anything but " : ""}a character of the Unicode kind ${code.slice(2, -1)}`;
    if (/^[ux]./.test(code)) return `the character with code ${code.slice(1).replace(/[{}]/g, "")}`;
    return ESCAPES[code] ?? `“${code}”`;
  }
  return `“${atom}”`;
}

/** Lists the parts of a valid pattern, one on each line, with nested parts indented. */
export function explain(pattern: string, dotAll = false): string {
  const lines: { source: string; depth: number; meaning: string }[] = [];
  const open: number[] = [];
  let rest = pattern;
  let group = 0;
  const take = (length: number) => {
    const part = rest.slice(0, length);
    rest = rest.slice(length);
    return part;
  };
  while (rest) {
    if (rest[0] === "(") {
      const found = GROUPS.find(([shape]) => shape.test(rest));
      const [start, name = ""] = found?.[0].exec(rest) ?? ["("];
      if (!found || name) group++;
      open.push(lines.length);
      lines.push({ source: take(start.length), depth: open.length - 1, meaning: found ? found[1](name) : `group ${group}, which contains` });
      continue;
    }
    const closing = rest[0] === ")";
    const depth = closing ? open.length - 1 : open.length;
    let source = take(closing ? 1 : ATOM.exec(rest)![0].length);
    // Plain characters in a row read as one word, unless the last one repeats.
    if (/^[^\\[.^$|)]$/u.test(source))
      while (rest && /^[^\\[.^$|()*+?{]/.test(rest)) {
        const next = String.fromCodePoint(rest.codePointAt(0)!).length;
        if (REPEAT.test(rest.slice(next))) break;
        source += take(next);
      }
    let meaning = closing ? "end of the group" : /^[^\\[.^$|]{2,}$/.test(source) ? `“${source}”` : describe(source, dotAll);
    const repeat = REPEAT.exec(rest)?.[0];
    if (repeat) {
      source += take(repeat.length);
      meaning += `, ${times(repeat)}`;
    }
    if (closing) open.pop();
    lines.push({ source, depth: Math.max(0, depth), meaning });
  }
  const width = Math.min(28, Math.max(0, ...lines.map(({ source, depth }) => depth * 2 + source.length)));
  return lines.map(({ source, depth, meaning }) => `${`${"  ".repeat(depth)}${source}`.padEnd(width)}  ${meaning}`).join("\n");
}
