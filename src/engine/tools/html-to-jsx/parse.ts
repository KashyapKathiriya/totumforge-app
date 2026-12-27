/** A small, forgiving HTML and SVG reader. It keeps character references as they were written. */

export interface Element {
  type: "element";
  name: string;
  attributes: [name: string, value: string | null][];
  children: Node[];
}
export type Node = Element | { type: "text" | "comment"; value: string };

export const VOID = new Set("area base br col embed hr img input keygen link meta param source track wbr".split(" "));
const RAW = new Set(["script", "style", "textarea", "title"]);
/** Opening the key closes an open element named in the value, up to the boundary. */
const CLOSES: Record<string, [string[], string[]]> = {
  li: [["li"], ["ul", "ol", "menu"]],
  dt: [["dt", "dd"], ["dl"]],
  dd: [["dt", "dd"], ["dl"]],
  tr: [["tr"], ["table", "tbody", "thead", "tfoot"]],
  td: [
    ["td", "th"],
    ["tr", "table"],
  ],
  th: [
    ["td", "th"],
    ["tr", "table"],
  ],
  tbody: [["thead", "tbody"], ["table"]],
  tfoot: [["thead", "tbody"], ["table"]],
  option: [["option"], ["select", "datalist", "optgroup"]],
  optgroup: [["optgroup"], ["select"]],
};
const ENDS_PARAGRAPH = new Set(
  "address article aside blockquote details div dl fieldset figcaption figure footer form h1 h2 h3 h4 h5 h6 header hr main menu nav ol p pre section table ul".split(
    " ",
  ),
);
const DEEPEST = 500;

const OPEN = /<([A-Za-z][^\s/>]*)/y;
const CLOSE = /<\/([A-Za-z][^\s/>]*)[^>]*>?/y;
const ATTRIBUTE = /[\s/]*([^\s"'>/=][^\s>/=]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/y;
const END = /\s*(\/?)>/y;

function at(pattern: RegExp, text: string, index: number) {
  pattern.lastIndex = index;
  return pattern.exec(text);
}

export function parse(html: string): { nodes: Node[]; unclosed: number; tooDeep: boolean } {
  const root: Element = { type: "element", name: "", attributes: [], children: [] };
  const stack = [root];
  const lower = html.toLowerCase();
  let text = "";
  let tooDeep = false;
  let unclosed = 0;
  const flush = () => {
    if (text) stack.at(-1)!.children.push({ type: "text", value: text });
    text = "";
  };
  let i = 0;
  while (i < html.length) {
    const next = html.indexOf("<", i);
    if (next !== i) {
      text += html.slice(i, next < 0 ? html.length : next);
      if (next < 0) break;
      i = next;
    }
    if (html.startsWith("<!--", i)) {
      flush();
      const end = html.indexOf("-->", i + 4);
      stack.at(-1)!.children.push({ type: "comment", value: html.slice(i + 4, end < 0 ? html.length : end) });
      i = end < 0 ? html.length : end + 3;
      continue;
    }
    // Doctype, CDATA marks and the XML declaration have no place in JSX.
    if (html.startsWith("<![CDATA[", i)) {
      const end = html.indexOf("]]>", i + 9);
      text += html
        .slice(i + 9, end < 0 ? html.length : end)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;");
      i = end < 0 ? html.length : end + 3;
      continue;
    }
    if (html[i + 1] === "!" || html[i + 1] === "?") {
      const end = html.indexOf(">", i);
      i = end < 0 ? html.length : end + 1;
      continue;
    }
    const closing = at(CLOSE, html, i);
    if (closing) {
      const name = closing[1].toLowerCase();
      const found = stack.findLastIndex((element, depth) => depth > 0 && element.name.toLowerCase() === name);
      if (found > 0) {
        flush();
        stack.length = found;
      }
      i += closing[0].length;
      continue;
    }
    const opening = at(OPEN, html, i);
    if (!opening) {
      text += "<";
      i++;
      continue;
    }
    flush();
    const name = opening[1];
    const tag = name.toLowerCase();
    i += opening[0].length;
    const attributes: Element["attributes"] = [];
    let match;
    while (!at(END, html, i) && (match = at(ATTRIBUTE, html, i))) {
      attributes.push([match[1], match[2] ?? match[3] ?? match[4] ?? null]);
      i += match[0].length;
    }
    const end = at(END, html, i);
    // A tag cut off before its ">" takes the rest of the text with it.
    const selfClosing = end?.[1] === "/";
    i = end ? i + end[0].length : html.length;

    const rule = CLOSES[tag];
    if (rule) {
      for (let depth = stack.length - 1; depth > 0; depth--) {
        const open = stack[depth].name.toLowerCase();
        if (rule[1].includes(open)) break;
        if (rule[0].includes(open)) stack.length = depth;
      }
    }
    if (ENDS_PARAGRAPH.has(tag) && stack.at(-1)!.name.toLowerCase() === "p") stack.pop();

    const element: Element = { type: "element", name, attributes, children: [] };
    stack.at(-1)!.children.push(element);
    if (selfClosing || VOID.has(tag)) continue;
    if (RAW.has(tag)) {
      let close = lower.indexOf(`</${tag}`, i);
      if (close < 0) close = html.length;
      if (close > i) element.children.push({ type: "text", value: html.slice(i, close) });
      const after = html.indexOf(">", close);
      i = after < 0 ? html.length : after + 1;
      continue;
    }
    if (stack.length > DEEPEST) {
      tooDeep = true;
      break;
    }
    stack.push(element);
  }
  flush();
  unclosed = stack.slice(1).filter((e) => !(e.name.toLowerCase() in CLOSES) && !["p", "html", "body", "head"].includes(e.name.toLowerCase())).length;
  return { nodes: root.children, unclosed, tooDeep };
}
