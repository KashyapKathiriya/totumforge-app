/** Reads HTML without a browser into a flat list of blocks, for tools that lay text out. */
import { CODES } from "./html-names";

export interface Span {
  text: string;
  b?: boolean;
  i?: boolean;
  code?: boolean;
  strike?: boolean;
  href?: string;
}
export type Block =
  | { type: "heading"; level: number; spans: Span[]; align?: "center" | "right" }
  | { type: "paragraph"; spans: Span[]; quote: number; align?: "center" | "right" }
  | { type: "item"; spans: Span[]; depth: number; marker: string; quote: number }
  | { type: "code"; text: string; quote: number }
  | { type: "table"; rows: Span[][][]; header: boolean }
  /** Width and height are in points, when the source says how large the picture stood. */
  | { type: "image"; src: string; alt: string; width?: number; height?: number }
  | { type: "rule" }
  | { type: "page" };

export interface HtmlNode {
  /** Empty for text. */
  name: string;
  attrs: Record<string, string>;
  children: HtmlNode[];
  text: string;
}

export const decodeEntities = (text: string) =>
  text.replace(/&(#x[\da-f]+|#\d+|[a-z][a-z\d]*);/gi, (whole, name: string) => {
    let code: number | undefined;
    if (name[0] === "#") code = name[1] === "x" || name[1] === "X" ? parseInt(name.slice(2), 16) : Number(name.slice(1));
    else code = name === "apos" ? 39 : CODES.get(name);
    return code !== undefined && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : whole;
  });

const VOID = new Set("area base br col embed hr img input link meta source track wbr".split(" "));
/** Elements whose content is not markup, or is never shown. */
const RAW = new Set(["script", "style", "textarea", "title"]);
const BLOCKS = new Set(
  "address article aside blockquote body dd div dl dt fieldset figcaption figure footer h1 h2 h3 h4 h5 h6 header hr html li main nav ol p pre section table tbody td tfoot th thead tr ul".split(
    " ",
  ),
);
const MOST_DEPTH = 200;

export function parseHtml(html: string): HtmlNode {
  const root: HtmlNode = { name: "#root", attrs: {}, children: [], text: "" };
  const stack = [root];
  const top = () => stack[stack.length - 1];
  const token = /<!--[\s\S]*?(?:-->|$)|<![^>]*>|<\?[^>]*>|<\/([a-zA-Z][\w:-]*)[^>]*>|<([a-zA-Z][\w:-]*)((?:[^>"']|"[^"]*"|'[^']*')*)>/g;
  const addText = (text: string) => {
    if (text) top().children.push({ name: "", attrs: {}, children: [], text: decodeEntities(text) });
  };
  /** Closes the nearest open element with one of these names, unless a fence is reached first. */
  const close = (names: string[], fences: string[] = []) => {
    for (let i = stack.length - 1; i > 0; i--) {
      if (names.includes(stack[i].name)) return void (stack.length = i);
      if (fences.includes(stack[i].name)) return;
    }
  };
  let at = 0;
  for (let match = token.exec(html); match; match = token.exec(html)) {
    addText(html.slice(at, match.index));
    at = token.lastIndex;
    if (match[1]) close([match[1].toLowerCase()]);
    else if (match[2]) {
      const name = match[2].toLowerCase().replace(/^\w+:/, "");
      const attrs: Record<string, string> = {};
      for (const [, key, a, b, c] of match[3].matchAll(/([^\s"'=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g))
        attrs[key.toLowerCase()] = decodeEntities(a ?? b ?? c ?? "");
      if (BLOCKS.has(name) && top().name === "p") close(["p"]);
      if (name === "li") close(["li"], ["ul", "ol"]);
      if (name === "tr") close(["tr"], ["table"]);
      if (name === "td" || name === "th") close(["td", "th"], ["tr", "table"]);
      const node: HtmlNode = { name, attrs, children: [], text: "" };
      top().children.push(node);
      if (RAW.has(name) && !match[3].endsWith("/")) {
        const end = new RegExp(`</${name}\\s*>`, "ig");
        end.lastIndex = at;
        const found = end.exec(html);
        at = token.lastIndex = found ? end.lastIndex : html.length;
      } else if (!VOID.has(name) && !match[3].endsWith("/") && stack.length < MOST_DEPTH) stack.push(node);
    }
  }
  addText(html.slice(at));
  return root;
}

const SKIP = new Set("script style template head noscript title iframe object svg math select button textarea".split(" "));
type Style = Omit<Span, "text">;

const textContent = (node: HtmlNode): string => (node.name ? node.children.map(textContent).join("") : node.text);

/** Collapses white space the way a browser does, across neighbouring spans. */
function tidy(spans: Span[]): Span[] {
  const out: Span[] = [];
  let space = true;
  for (const span of spans) {
    let text = span.text === "\n" ? "\n" : span.text.replace(/[ \t\r\n\f]+/g, " ");
    if (space && text.startsWith(" ")) text = text.slice(1);
    if (!text) continue;
    space = /[ \n]$/.test(text);
    out.push({ ...span, text });
  }
  const last = out[out.length - 1];
  if (last) {
    last.text = last.text.replace(/\s+$/, "");
    if (!last.text) out.pop();
  }
  return out;
}

export function htmlToBlocks(html: string): Block[] {
  const blocks: Block[] = [];
  let spans: Span[] = [];
  let pending: { depth: number; marker: string } | null = null;
  let quote = 0;
  const flush = () => {
    const clean = tidy(spans);
    spans = [];
    if (!clean.length) return;
    if (pending) {
      blocks.push({ type: "item", spans: clean, ...pending, quote });
      pending = { ...pending, marker: "" };
    } else blocks.push({ type: "paragraph", spans: clean, quote });
  };
  const inline = (node: HtmlNode, style: Style, into: Span[]) => {
    if (!node.name) into.push({ ...style, text: node.text });
    else if (node.name === "br") into.push({ ...style, text: "\n" });
    else if (node.name === "img") into.push({ ...style, text: node.attrs.alt ?? "" });
    else if (!SKIP.has(node.name)) for (const child of node.children) inline(child, styled(node, style), into);
  };
  const styled = ({ name, attrs }: HtmlNode, style: Style): Style => {
    if (name === "b" || name === "strong") return { ...style, b: true };
    if (name === "i" || name === "em" || name === "cite") return { ...style, i: true };
    if (name === "code" || name === "kbd" || name === "samp" || name === "tt") return { ...style, code: true };
    if (name === "del" || name === "s" || name === "strike") return { ...style, strike: true };
    if (name === "a" && attrs.href) return { ...style, href: attrs.href };
    return style;
  };
  const walk = (node: HtmlNode, style: Style, lists: { ordered: boolean; next: number }[]) => {
    const { name, attrs, children } = node;
    const down = (inner = style) => children.forEach((child) => walk(child, inner, lists));
    if (!name) return void spans.push({ ...style, text: node.text });
    if (SKIP.has(name)) return;
    const heading = /^h([1-6])$/.exec(name);
    if (heading) {
      flush();
      const inner: Span[] = [];
      children.forEach((child) => inline(child, style, inner));
      const clean = tidy(inner);
      if (clean.length) blocks.push({ type: "heading", level: Number(heading[1]), spans: clean });
    } else if (name === "br") spans.push({ ...style, text: "\n" });
    else if (name === "hr") {
      flush();
      blocks.push({ type: "rule" });
    } else if (name === "img") {
      flush();
      blocks.push({ type: "image", src: attrs.src ?? "", alt: attrs.alt ?? "" });
    } else if (name === "pre") {
      flush();
      const text = textContent(node).replace(/^\n/, "").replace(/\n$/, "");
      blocks.push({ type: "code", text, quote });
    } else if (name === "table") {
      flush();
      const rows: Span[][][] = [];
      let header = false;
      const find = (from: HtmlNode, inHead: boolean) => {
        for (const child of from.children) {
          if (child.name === "tr") {
            const cells = child.children.filter((cell) => cell.name === "td" || cell.name === "th");
            if (!rows.length) header = inHead || (cells.length > 0 && cells.every((cell) => cell.name === "th"));
            rows.push(
              cells.map((cell) => {
                const inner: Span[] = [];
                cell.children.forEach((part) => inline(part, {}, inner));
                return tidy(inner);
              }),
            );
          } else if (child.name) find(child, inHead || child.name === "thead");
        }
      };
      find(node, false);
      if (rows.length) blocks.push({ type: "table", rows, header });
    } else if (name === "ul" || name === "ol") {
      flush();
      const outer = pending;
      pending = null;
      lists.push({ ordered: name === "ol", next: Number(attrs.start) || 1 });
      down();
      flush();
      lists.pop();
      pending = outer;
    } else if (name === "li") {
      flush();
      const list = lists[lists.length - 1];
      pending = { depth: Math.max(0, lists.length - 1), marker: list?.ordered ? `${list.next++}.` : "•" };
      down();
      flush();
      pending = null;
    } else if (name === "input") {
      if (attrs.type === "checkbox") spans.push({ text: "checked" in attrs ? "[x] " : "[ ] " });
    } else if (name === "blockquote") {
      flush();
      quote++;
      down();
      flush();
      quote--;
    } else if (BLOCKS.has(name)) {
      flush();
      down();
      flush();
    } else down(styled(node, style));
  };
  walk(parseHtml(html), {}, []);
  flush();
  return blocks;
}

export const plainText = (spans: Span[]) => spans.map((span) => span.text).join("");

export const blocksToText = (blocks: Block[]) =>
  blocks
    .map((block) => {
      if (block.type === "heading" || block.type === "paragraph") return plainText(block.spans);
      if (block.type === "item") return `${"  ".repeat(block.depth)}${block.marker} ${plainText(block.spans)}`;
      if (block.type === "code") return block.text;
      if (block.type === "table") return block.rows.map((row) => row.map(plainText).join("\t")).join("\n");
      if (block.type === "image") return block.alt ? `[${block.alt}]` : "";
      return "";
    })
    .filter(Boolean)
    .join("\n\n");

const escapeMd = (text: string) => text.replace(/[\\`*_[\]<>]/g, "\\$&");

export function spansToMarkdown(spans: Span[], cell = false): string {
  return spans
    .map(({ text, b, i, code, strike, href }) => {
      if (text === "\n") return cell ? " " : "\\\n";
      const [, before, inner, after] = /^(\s*)([\s\S]*?)(\s*)$/.exec(text)!;
      if (!inner) return text;
      let out = code ? (inner.includes("`") ? `\`\` ${inner} \`\`` : `\`${inner}\``) : escapeMd(inner);
      if (b) out = `**${out}**`;
      if (i) out = `*${out}*`;
      if (strike) out = `~~${out}~~`;
      if (href) out = `[${out}](${href.replace(/[()\s]/g, (c) => encodeURIComponent(c).replace("(", "%28").replace(")", "%29"))})`;
      return before + (cell ? out.replace(/\|/g, "\\|") : out) + after;
    })
    .join("");
}

export function blocksToMarkdown(blocks: Block[]): string {
  let out = "";
  let before = "";
  for (const block of blocks) {
    let text = "";
    const quoted = "quote" in block ? "> ".repeat(block.quote) : "";
    if (block.type === "heading") text = `${"#".repeat(block.level)} ${spansToMarkdown(block.spans, true)}`;
    else if (block.type === "paragraph") text = spansToMarkdown(block.spans).replace(/^([#+-]|\d+\.)(\s)/, "\\$1$2");
    else if (block.type === "item")
      text = `${"   ".repeat(block.depth)}${block.marker === "•" ? "-" : block.marker || " "} ${spansToMarkdown(block.spans)}`;
    else if (block.type === "code") {
      const fence = block.text.includes("```") ? "````" : "```";
      text = `${fence}\n${block.text}\n${fence}`;
    } else if (block.type === "table") {
      const width = Math.max(...block.rows.map((row) => row.length));
      const line = (row: Span[][]) => `| ${Array.from({ length: width }, (_, i) => spansToMarkdown(row[i] ?? [], true) || " ").join(" | ")} |`;
      text = [line(block.rows[0]), `|${" --- |".repeat(width)}`, ...block.rows.slice(1).map(line)].join("\n");
    } else if (block.type === "image") text = `![${escapeMd(block.alt)}](${block.src})`;
    else if (block.type === "rule") text = "---";
    else continue;
    if (quoted) text = text.replace(/^/gm, quoted);
    if (out) out += block.type === "item" && before === "item" ? "\n" : "\n\n";
    out += text;
    before = block.type;
  }
  return out ? `${out}\n` : "";
}

const escapeHtml = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function spansToHtml(spans: Span[]) {
  return spans
    .map(({ text, b, i, code, strike, href }) => {
      let out = text === "\n" ? "<br>" : escapeHtml(text);
      if (code) out = `<code>${out}</code>`;
      if (b) out = `<strong>${out}</strong>`;
      if (i) out = `<em>${out}</em>`;
      if (strike) out = `<del>${out}</del>`;
      if (href && /^(https?:|mailto:|#)/i.test(href)) out = `<a href="${escapeHtml(href)}">${out}</a>`;
      return out;
    })
    .join("");
}

/** Clean HTML without any page around it. */
export function blocksToHtml(blocks: Block[]): string {
  const out: string[] = [];
  const open: string[] = [];
  const closeLists = (to: number) => {
    while (open.length > to) out.push(`</li></${open.pop()}>`);
  };
  for (const block of blocks) {
    if (block.type === "item") {
      const tag = block.marker === "•" || !block.marker ? "ul" : "ol";
      closeLists(block.depth + 1);
      if (open.length === block.depth + 1 && open[block.depth] !== tag && block.marker) closeLists(block.depth);
      if (open.length === block.depth + 1) out.push("</li><li>");
      while (open.length < block.depth + 1) {
        open.push(tag);
        out.push(`<${tag}><li>`);
      }
      out.push(spansToHtml(block.spans));
      continue;
    }
    closeLists(0);
    if (block.type === "heading") out.push(`<h${block.level}>${spansToHtml(block.spans)}</h${block.level}>`);
    else if (block.type === "paragraph") out.push(`<p>${spansToHtml(block.spans)}</p>`);
    else if (block.type === "code") out.push(`<pre><code>${escapeHtml(block.text)}</code></pre>`);
    else if (block.type === "table") {
      const rows = block.rows.map((row, r) => {
        const tag = block.header && !r ? "th" : "td";
        return `<tr>${row.map((cell) => `<${tag}>${spansToHtml(cell)}</${tag}>`).join("")}</tr>`;
      });
      out.push(`<table>\n${rows.join("\n")}\n</table>`);
    } else if (block.type === "image") out.push(`<img src="${escapeHtml(block.src)}" alt="${escapeHtml(block.alt)}">`);
    else if (block.type === "rule") out.push("<hr>");
  }
  closeLists(0);
  return out.join("\n");
}
