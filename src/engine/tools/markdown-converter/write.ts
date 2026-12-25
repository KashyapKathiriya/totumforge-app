import { BLOCK, type Element, type Node } from "./html";

/** Turns a tree into Markdown, or into plain text when `markdown` is false. */
export interface Style {
  markdown: boolean;
  /** Plain text keeps link addresses in brackets. */
  links: boolean;
}

const HIDDEN = new Set("head script style template noscript title iframe svg object".split(" "));
const isElement = (node: Node): node is Element => typeof node !== "string";
const isBlock = (node: Node) => isElement(node) && (BLOCK.has(node.tag) || HIDDEN.has(node.tag));
/** A hard line break, kept apart from the spaces that are collapsed. */
const BREAK = "\u0001";

const escapeText = (text: string) =>
  text
    .replace(/[\\`*[\]]/g, "\\$&")
    .replace(/(?<![\p{L}\p{N}])_|_(?![\p{L}\p{N}])/gu, "\\_")
    .replace(/<(?=[a-zA-Z/!?])/g, "\\<")
    .replace(/&(?=#?\w+;)/g, "\\&")
    .replace(/~~/g, "\\~\\~");
/** Characters that only mean something at the start of a line. */
const escapeStart = (line: string) => line.replace(/^(#{1,6}(?= |$)|>|[-+](?= |$)|=+$|-+$)/, "\\$1").replace(/^(\d{1,9})([.)])(?= |$)/, "$1\\$2");

/** Text as it sits inside code, with its spaces kept. */
function rawText(node: Node): string {
  if (!isElement(node)) return node;
  if (node.tag === "br") return "\n";
  return node.children.map(rawText).join("");
}

function fenced(code: string, language: string) {
  const longest = Math.max(2, ...(code.match(/`+/g) ?? []).map((run) => run.length));
  const fence = "`".repeat(longest + 1);
  return `${fence}${language}\n${code}\n${fence}`;
}
function inlineCode(code: string) {
  const text = code.replace(/\n/g, " ");
  const runs = new Set(text.match(/`+/g) ?? []);
  let fence = "`";
  while (runs.has(fence)) fence += "`";
  const pad = text.startsWith("`") || text.endsWith("`") ? " " : "";
  return text ? `${fence}${pad}${text}${pad}${fence}` : "";
}
/** Spaces must stay outside the marks, or the marks are read as ordinary characters. */
const surround = (inner: string, mark: string) => {
  const [, before, body, after] = /^(\s*)([\s\S]*?)(\s*)$/.exec(inner)!;
  return body ? `${before}${mark}${body}${mark}${after}` : inner;
};
const address = (url: string) => (/[\s()<>]/.test(url) ? `<${url.replace(/[<>]/g, encodeURIComponent)}>` : url);

function inline(node: Node, style: Style): string {
  if (!isElement(node)) {
    const text = node.replace(/[ \t\n\r\f]+/g, " ");
    return style.markdown ? escapeText(text) : text;
  }
  if (HIDDEN.has(node.tag)) return "";
  const inner = () => node.children.map((child) => inline(child, style)).join("");
  const { tag, attributes } = node;
  if (tag === "br") return BREAK;
  if (tag === "img") {
    const alt = attributes.alt ?? "";
    if (!style.markdown) return alt;
    return attributes.src ? `![${escapeText(alt)}](${address(attributes.src)})` : escapeText(alt);
  }
  if (tag === "input") return attributes.type === "checkbox" ? ("checked" in attributes ? "[x] " : "[ ] ") : "";
  if (tag === "a") {
    const text = inner();
    const href = attributes.href ?? "";
    if (!href || /^javascript:/i.test(href)) return text;
    if (!style.markdown) return style.links && text.trim() !== href && !href.startsWith("#") ? `${text} (${href})` : text;
    if (text === escapeText(href) && /^[a-z][a-z\d+.-]+:[^\s<>]*$/i.test(href)) return `<${href}>`;
    const title = attributes.title ? ` "${attributes.title.replace(/["\\]/g, "\\$&")}"` : "";
    return `[${text.replaceAll(BREAK, " ")}](${address(href)}${title})`;
  }
  // A block inside a line still needs space around it.
  if (BLOCK.has(tag)) return ` ${inner()} `;
  if (!style.markdown) return inner();
  if (tag === "code" || tag === "kbd" || tag === "samp") return inlineCode(rawText(node));
  if (tag === "strong" || tag === "b") return surround(inner(), "**");
  if (tag === "em" || tag === "i") return surround(inner(), "*");
  if (tag === "del" || tag === "s" || tag === "strike") return surround(inner(), "~~");
  return inner();
}

/** Joins a run of text and inline elements into one paragraph. */
function paragraph(nodes: Node[], style: Style): string {
  const text = nodes
    .map((node) => inline(node, style))
    .join("")
    .replace(/ {2,}/g, " ")
    .trim();
  const lines = text.split(BREAK).map((line) => line.trim());
  while (lines.length && !lines[lines.length - 1]) lines.pop();
  if (!style.markdown) return lines.join("\n");
  return lines.map(escapeStart).join("\\\n");
}

const indent = (text: string, first: string, rest: string) =>
  text
    .split("\n")
    .map((line, i) => (i === 0 ? first + line : line ? rest + line : ""))
    .join("\n");

function list(node: Element, style: Style): string {
  const ordered = node.tag === "ol";
  let number = Number.parseInt(node.attributes.start ?? "1", 10);
  if (!Number.isFinite(number) || number < 0) number = 1;
  const items = node.children.filter(isElement).filter((child) => !HIDDEN.has(child.tag));
  // Paragraphs inside items make a loose list, with a blank line between them.
  const loose = items.some((item) => item.children.some((child) => isElement(child) && child.tag === "p"));
  return items
    .map((item) => {
      const marker = ordered ? `${number++}. ` : "- ";
      const parts = blocks(item.tag === "li" ? item.children : [item], style);
      const body = parts.join(loose ? "\n\n" : "\n");
      return indent(body, marker, " ".repeat(marker.length)).trimEnd();
    })
    .join(loose ? "\n\n" : "\n");
}

function rowsOf(node: Element): Element[] {
  return node.children
    .filter(isElement)
    .flatMap((child) => (child.tag === "tr" ? [child] : ["thead", "tbody", "tfoot"].includes(child.tag) ? rowsOf(child) : []));
}
function table(node: Element, style: Style): string {
  const rows = rowsOf(node).map((row) =>
    row.children
      .filter(isElement)
      .filter((cell) => cell.tag === "td" || cell.tag === "th")
      .map((cell) => {
        const text = paragraph(cell.children, style).replace(/\\?\n/g, " ");
        return style.markdown ? text.replace(/\|/g, "\\|") : text;
      }),
  );
  if (!rows.length) return "";
  if (!style.markdown) return rows.map((row) => row.join("\t")).join("\n");
  const width = rows.reduce((most, row) => Math.max(most, row.length), 1);
  const line = (row: string[]) => `| ${Array.from({ length: width }, (_, i) => row[i] ?? "").join(" | ")} |`;
  return [line(rows[0]), line(Array<string>(width).fill("---")), ...rows.slice(1).map(line)].join("\n");
}

function block(node: Element, style: Style): string[] {
  const { tag, children } = node;
  if (HIDDEN.has(tag)) return [];
  if (tag === "hr") return style.markdown ? ["---"] : [];
  if (tag === "pre") {
    const code = rawText(node).replace(/^\n/, "").replace(/\n$/, "");
    if (!style.markdown) return code ? [code] : [];
    const inside = children.find((child): child is Element => isElement(child) && child.tag === "code");
    const language = /(?:^|\s)(?:language|lang)-([\w+#.-]+)/.exec(`${inside?.attributes.class ?? ""} ${node.attributes.class ?? ""}`)?.[1] ?? "";
    return [fenced(code, language)];
  }
  if (tag === "ul" || tag === "ol") return [list(node, style)].filter(Boolean);
  if (tag === "table") {
    const caption = children.find((child): child is Element => isElement(child) && child.tag === "caption");
    return [caption ? paragraph(caption.children, style) : "", table(node, style)].filter(Boolean);
  }
  if (tag === "blockquote") {
    const body = blocks(children, style).join("\n\n");
    if (!body) return [];
    return [style.markdown ? body.replace(/^.*$/gm, (line) => (line ? `> ${line}` : ">")) : body];
  }
  const heading = /^h([1-6])$/.exec(tag);
  if (heading) {
    const text = paragraph(children, style).replace(/\\?\n/g, " ");
    return text ? [style.markdown ? `${"#".repeat(Number(heading[1]))} ${text.replace(/#+$/, "\\$&")}` : text] : [];
  }
  return blocks(children, style);
}

export function blocks(nodes: Node[], style: Style): string[] {
  const found: string[] = [];
  let run: Node[] = [];
  const flush = () => {
    const text = paragraph(run, style);
    if (text) found.push(text);
    run = [];
  };
  for (const node of nodes) {
    // Some wrappers, such as a link around a whole card, hold blocks.
    const holds = isElement(node) && !isBlock(node) && node.children.some(isBlock);
    if (isBlock(node) || holds) {
      flush();
      for (const part of block(node as Element, style)) found.push(part);
    } else run.push(node);
  }
  flush();
  return found;
}
