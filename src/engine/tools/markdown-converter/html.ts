/** A small HTML reader. A Web Worker has no DOMParser, and only the tree's shape is needed here. */
import { CODES } from "../../core/html-names";

export interface Element {
  tag: string;
  attributes: Record<string, string>;
  children: Node[];
}
export type Node = Element | string;

const VOID = new Set("area base br col embed hr img input link meta source track wbr".split(" "));
/** Their content is not markup. */
const RAW = new Set("script style textarea title".split(" "));
export const BLOCK = new Set(
  (
    "address article aside blockquote body caption dd details dialog div dl dt fieldset figcaption figure footer form h1 h2 h3 h4 h5 h6 " +
    "head header hr html li main nav ol p pre section summary table tbody td tfoot th thead tr ul"
  ).split(" "),
);
/** Opening one of these closes an open one of those, unless a boundary comes first. */
const CLOSES: Record<string, [string[], string[]]> = {
  li: [["li"], ["ul", "ol"]],
  dt: [["dt", "dd"], ["dl"]],
  dd: [["dt", "dd"], ["dl"]],
  tr: [["tr"], ["table"]],
  td: [
    ["td", "th"],
    ["tr", "table"],
  ],
  th: [
    ["td", "th"],
    ["tr", "table"],
  ],
  thead: [["thead", "tbody", "tfoot"], ["table"]],
  tbody: [["thead", "tbody", "tfoot"], ["table"]],
  tfoot: [["thead", "tbody", "tfoot"], ["table"]],
};
/** Deeper tags are read as part of their parent, so that the writers cannot run out of stack. */
const DEEPEST = 200;

export function decode(text: string): string {
  return text.replace(/&(#[xX][\da-fA-F]+|#\d+|[a-zA-Z][a-zA-Z\d]*);/g, (whole, body: string) => {
    let code: number | undefined;
    if (body[0] === "#") code = /^#x/i.test(body) ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10);
    else code = CODES.get(body);
    if (code === undefined) return whole;
    // Codes 128 to 159 mean the characters that Windows keeps there, such as &#146; for an apostrophe.
    if (code >= 128 && code < 160) return new TextDecoder("windows-1252").decode(Uint8Array.of(code));
    return code === 0 || code > 0x10ffff || (code >= 0xd800 && code <= 0xdfff) ? "\uFFFD" : String.fromCodePoint(code);
  });
}

function readAttributes(source: string): Record<string, string> {
  const found: [string, string][] = [];
  for (const [, name, double, single, bare] of source.matchAll(/([^\s"'=<>/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g))
    found.push([name.toLowerCase(), decode(double ?? single ?? bare ?? "")]);
  return Object.fromEntries(found);
}

/** Where the tag's ">" is. A quoted value may hold one of its own. */
function tagEnd(source: string, from: number): number {
  let equals = false;
  for (let i = from; i < source.length; i++) {
    const c = source[i];
    if (c === ">") return i;
    if (equals && (c === '"' || c === "'")) {
      i = source.indexOf(c, i + 1);
      if (i < 0) return -1;
    }
    if (!/\s/.test(c)) equals = c === "=";
  }
  return -1;
}

export function parseHtml(source: string): Element {
  const root: Element = { tag: "", attributes: {}, children: [] };
  const open: Element[] = [root];
  const add = (node: Node) => open[open.length - 1].children.push(node);
  // A comment, a declaration, or the start of a tag.
  const token = /<!--[\s\S]*?(?:-->|$)|<[!?][^>]*>?|<(\/?)([a-zA-Z][^\s/<>]*)/g;
  let from = 0;
  for (let match = token.exec(source); match; match = token.exec(source)) {
    const [whole, closing, name] = match;
    let rest = "";
    let after = match.index + whole.length;
    if (name !== undefined) {
      const end = tagEnd(source, after);
      // A tag that never ends swallows the rest, as it does in a browser.
      if (end < 0) {
        add(decode(source.slice(from, match.index)));
        from = source.length;
        break;
      }
      rest = source.slice(after, end);
      after = end + 1;
    }
    if (match.index > from) add(decode(source.slice(from, match.index)));
    from = token.lastIndex = after;
    if (name === undefined) continue;
    const tag = name.toLowerCase();
    if (closing) {
      for (let i = open.length - 1; i > 0; i--)
        if (open[i].tag === tag) {
          open.length = i;
          break;
        }
      continue;
    }
    // A block ends a paragraph that was left open.
    if (BLOCK.has(tag) && open[open.length - 1].tag === "p") open.pop();
    const rule = CLOSES[tag];
    if (rule)
      for (let i = open.length - 1; i > 0 && !rule[1].includes(open[i].tag); i--)
        if (rule[0].includes(open[i].tag)) {
          open.length = i;
          break;
        }
    const element: Element = { tag, attributes: readAttributes(rest), children: [] };
    add(element);
    if (RAW.has(tag)) {
      const end = new RegExp(`</${tag}[^>]*>`, "gi");
      end.lastIndex = from;
      const close = end.exec(source);
      element.children.push(source.slice(from, close?.index));
      from = token.lastIndex = close ? end.lastIndex : source.length;
    } else if (!VOID.has(tag) && open.length < DEEPEST) open.push(element);
  }
  if (from < source.length) add(decode(source.slice(from)));
  return root;
}
