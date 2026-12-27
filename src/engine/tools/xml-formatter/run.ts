import { XMLValidator } from "fast-xml-parser";
import { ToolError, type RecordOutput, type RunTool } from "../../core/contract";
import { byteLength, count, textOutput } from "../../core/text";

const LONGEST = 2_000_000;
const DEEPEST = 500;

interface Element {
  kind: "element";
  name: string;
  /** Values as written, with their quotes. */
  attributes: [string, string][];
  children: Node[];
  empty: boolean;
  order: number;
}
type Node = Element | { kind: "text" | "cdata" | "comment" | "other"; raw: string; order: number };

const fail = (message: string, fix: string, at?: { line: number; column: number }) => new ToolError("invalid_input", message, { fix, at });

/** Rules of XML that the validator lets through. */
function strict(xml: string, raw: string, index: number, custom: boolean) {
  const wrong = (at: number, fix: string) => {
    const before = xml.slice(0, index + at).split("\n");
    const place = { line: before.length, column: before[before.length - 1].length + 1 };
    return fail(`This is not well-formed XML. It breaks at line ${place.line}, column ${place.column}.`, fix, place);
  };
  const control = raw.search(/[\x00-\x08\v\f\x0e-\x1f\ufffe\uffff]/);
  if (control >= 0) throw wrong(control, "Remove the invisible control character here.");
  if (raw.startsWith("<!--")) {
    if (/--/.test(raw.slice(4, -3)) || raw.endsWith("--->")) throw wrong(raw.indexOf("--", 4), "A comment cannot hold two hyphens in a row.");
    return;
  }
  if (/^<\?xml\s/.test(raw) && index) throw wrong(0, "The <?xml …?> line can only be at the very start.");
  if (/^<[!?/]/.test(raw)) return;
  const open = raw[0] === "<" ? raw.indexOf("<", 1) : -1;
  if (open > 0) throw wrong(open, "Write < as &lt; inside a value.");
  const end = raw[0] === "<" ? -1 : raw.indexOf("]]>");
  if (end >= 0) throw wrong(end, "Write ]]> as ]]&gt; in text.");
  for (const { index: at } of raw.matchAll(/&/g)) {
    const name = /^&(?:#(\d+)|#x([\da-fA-F]+)|([^\s&;<"']+));/.exec(raw.slice(at, at + 200));
    if (!name) throw wrong(at, "Write & as &amp;.");
    // A doctype can define more names.
    if (name[3] && !custom && !Object.hasOwn(NAMED, name[3]))
      throw wrong(at, `XML does not know ${name[0]}. Write the character itself, or its number, such as &#160; for a no-break space.`);
    const code = name[1] ? Number(name[1]) : name[2] ? parseInt(name[2], 16) : 32;
    if ((code < 32 && ![9, 10, 13].includes(code)) || (code >= 0xd800 && code <= 0xdfff) || code === 0xfffe || code === 0xffff || code > 0x10ffff)
      throw wrong(at, `XML does not allow the character ${name[0]}.`);
  }
}

/** Reads text that the validator has accepted into a tree that keeps comments, CDATA and the doctype. */
function read(xml: string) {
  const root: Element = { kind: "element", name: "", attributes: [], children: [], empty: false, order: 0 };
  const open = [root];
  let order = 0;
  const token =
    /<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>|<\?[\s\S]*?\?>|<!DOCTYPE(?:[^[>"']|"[^"]*"|'[^']*'|\[(?:[^\]"']|"[^"]*"|'[^']*')*\])*>|<(?:[^>"']|"[^"]*"|'[^']*')*>|[^<]+/gy;
  let end = 0;
  const custom = /<!DOCTYPE/.test(xml);
  for (let found = token.exec(xml); found; found = token.exec(xml)) {
    const raw = found[0];
    end = token.lastIndex;
    strict(xml, raw, found.index, custom);
    const parent = open[open.length - 1];
    if (raw.startsWith("</")) {
      if (open.length === 1) throw fail("There is a closing tag with nothing to close.", `Remove ${raw.slice(0, 40)}.`);
      open.pop();
    } else if (raw.startsWith("<!--")) parent.children.push({ kind: "comment", raw, order: ++order });
    else if (raw.startsWith("<![CDATA[")) parent.children.push({ kind: "cdata", raw, order: ++order });
    else if (raw.startsWith("<?") || raw.startsWith("<!")) parent.children.push({ kind: "other", raw, order: ++order });
    else if (raw.startsWith("<")) {
      const name = /^<([^\s/>]+)/.exec(raw)?.[1] ?? "";
      const attributes = [...raw.slice(name.length + 1).matchAll(/([^\s=/>]+)\s*=\s*("[^"]*"|'[^']*')/g)].map((m): [string, string] => [m[1], m[2]]);
      const element: Element = { kind: "element", name, attributes, children: [], empty: raw.endsWith("/>"), order: ++order };
      parent.children.push(element);
      if (!element.empty) {
        open.push(element);
        if (open.length > DEEPEST)
          throw new ToolError("too_large", `The XML is nested more than ${DEEPEST} levels deep.`, { fix: "Paste a smaller part of it." });
      }
    } else parent.children.push({ kind: "text", raw, order: ++order });
  }
  if (end !== xml.length || open.length > 1) throw fail("Part of the XML is never closed.", "Look for a missing > or closing tag.");
  return root;
}

function parse(source: string) {
  const xml = source.replace(/^\uFEFF/, "").trim();
  if (!xml) throw fail("There is no XML.", "Paste an XML document.");
  const checked = XMLValidator.validate(xml);
  if (checked !== true) {
    const { line, col, msg } = checked.err;
    const at = { line, column: col || 1 };
    throw fail(`This is not well-formed XML. It breaks at line ${at.line}, column ${at.column}.`, msg, at);
  }
  const document = read(xml);
  const tops = document.children.filter((node) => node.kind === "element");
  // The validator lets these two through.
  if (tops.length !== 1) throw fail("XML needs exactly one outer element.", "Wrap everything in one element.");
  if (document.children.some((node) => (node.kind === "text" && node.raw.trim()) || node.kind === "cdata"))
    throw fail("There is text outside the outer element.", "Move it inside the element, or remove it.");
  return { document, root: tops[0] as Element, xml };
}

const startTag = (element: Element) => `<${element.name}${element.attributes.map(([k, v]) => ` ${k}=${v}`).join("")}${element.empty ? "/>" : ">"}`;

/** Writes a node with its text left exactly as it was. */
function verbatim(node: Node, comments: boolean): string {
  if (node.kind === "comment") return comments ? node.raw : "";
  if (node.kind !== "element") return node.raw;
  if (node.empty) return startTag(node);
  return `${startTag(node)}${node.children.map((child) => verbatim(child, comments)).join("")}</${node.name}>`;
}

/** An element whose space means something: it holds text, or asks for space to be kept. */
const keeps = (element: Element) =>
  element.attributes.some(([k, v]) => k === "xml:space" && v.slice(1, -1) === "preserve") ||
  element.children.some((c) => c.kind === "cdata" || (c.kind === "text" && c.raw.trim())) ||
  element.children.every((c) => c.kind === "text");

/** `indent` is "" to minify. */
function write(node: Node, indent: string, comments: boolean, depth: number): string[] {
  const pad = indent.repeat(depth);
  if (node.kind === "text") return node.raw.trim() ? [pad + node.raw.trim()] : [];
  if (node.kind === "comment" && !comments) return [];
  if (node.kind !== "element" || node.empty || keeps(node)) return [pad + verbatim(node, comments)];
  const inner = node.children.flatMap((child) => write(child, indent, comments, depth + 1));
  if (!inner.length) return [`${pad}${startTag(node)}</${node.name}>`];
  return [pad + startTag(node), ...inner, `${pad}</${node.name}>`];
}

const NAMED: Record<string, string> = { lt: "<", gt: ">", amp: "&", apos: "'", quot: '"' };
const decode = (text: string) =>
  text.replace(/&(#x[\da-fA-F]+|#\d+|\w+);/g, (whole, name: string) => {
    if (name[0] !== "#") return NAMED[name] ?? whole;
    const code = name[1] === "x" ? parseInt(name.slice(2), 16) : Number(name.slice(1));
    return code <= 0x10ffff ? String.fromCodePoint(code) : whole;
  });

/** The text of an element and everything under it. */
const textOf = (node: Node): string =>
  node.kind === "element"
    ? node.children.map(textOf).join("")
    : node.kind === "text"
      ? decode(node.raw)
      : node.kind === "cdata"
        ? node.raw.slice(9, -3)
        : "";

const badPath = () => fail("This path cannot be read.", "Write steps such as /library/book[1]/title, //book[@id='2'] or //book/@id.");

const elements = (node: Element) => node.children.filter((c): c is Element => c.kind === "element");

function test(element: Element, position: number, size: number, rule: string): boolean {
  if (/^\d+$/.test(rule)) return position === Number(rule);
  if (rule === "last()") return position === size;
  const found = /^(@?[^\s=!@[\]'"()/]+|text\(\))\s*(?:(!?=)\s*(?:'([^']*)'|"([^"]*)"))?$/.exec(rule);
  if (!found) throw badPath();
  const [, name, sign, single, double] = found;
  const values =
    name[0] === "@"
      ? element.attributes.filter(([k]) => k === name.slice(1)).map(([, v]) => decode(v.slice(1, -1)))
      : name === "text()"
        ? [textOf(element)]
        : elements(element)
            .filter((c) => c.name === name)
            .map(textOf);
  if (!sign) return values.length > 0;
  const wanted = single ?? double;
  return values.some((value) => (value === wanted) === (sign === "="));
}

/** A small part of XPath: child and descendant steps, *, @name, text() and simple [filters]. */
function select(document: Element, path: string): (Element | string)[] {
  const step = /\s*(\/\/|\/)?\s*(text\(\)|@?(?:\*|[^\s/[\]@=()'"*]+))((?:\s*\[(?:[^\]'"]|'[^']*'|"[^"]*")*\])*)\s*/y;
  let context: Element[] = [document];
  let steps = 0;
  while (step.lastIndex < path.length) {
    const found = step.exec(path);
    if (!found || ++steps > 30 || (steps > 1 && !found[1])) throw badPath();
    const [, slash, name, filters] = found;
    const last = step.lastIndex >= path.length;
    if (slash === "//") {
      const all = new Set<Element>();
      const walk = (node: Element) => {
        if (all.has(node)) return;
        all.add(node);
        elements(node).forEach(walk);
      };
      context.forEach(walk);
      context = [...all].sort((a, b) => a.order - b.order);
    }
    if (name[0] === "@" || name === "text()") {
      if (!last || filters) throw badPath();
      return context.flatMap((node) =>
        name === "text()"
          ? node.children.filter((c) => c.kind === "cdata" || (c.kind === "text" && c.raw.trim())).map((c) => textOf(c).trim())
          : node.attributes.filter(([k]) => name === "@*" || k === name.slice(1)).map(([, v]) => decode(v.slice(1, -1))),
      );
    }
    const rules = [...filters.matchAll(/\[((?:[^\]'"]|'[^']*'|"[^"]*")*)\]/g)].map((m) => m[1].trim());
    const next: Element[] = [];
    for (const node of context) {
      let matches = elements(node).filter((c) => name === "*" || c.name === name);
      for (const rule of rules) matches = matches.filter((c, i) => test(c, i + 1, matches.length, rule));
      for (const match of matches) next.push(match);
    }
    context = next.sort((a, b) => a.order - b.order);
  }
  if (!steps) throw badPath();
  return context;
}

export const run: RunTool = (inputs, options) => {
  const source = String(inputs.xml ?? "");
  if (source.length > LONGEST) throw new ToolError("too_large", "The XML is longer than 2 million characters.", { fix: "Paste a smaller document." });
  const { document, root, xml } = parse(source);
  const indent = options.indent === "tab" ? "\t" : " ".repeat(Number(options.indent));
  const comments = Boolean(options.comments);

  if (options.action === "validate") {
    let total = 0;
    let deepest = 0;
    const walk = (node: Element, depth: number) => {
      total++;
      deepest = Math.max(deepest, depth);
      elements(node).forEach((child) => walk(child, depth + 1));
    };
    walk(root, 1);
    const output: RecordOutput = {
      kind: "record",
      rows: [
        { label: "Result", value: "Well formed", note: "not checked against a DTD or schema", tone: "good" },
        { label: "Outer element", value: root.name },
        { label: "Elements", value: total.toLocaleString("en") },
        { label: "Levels", value: String(deepest) },
      ],
      facts: ["Well formed"],
    };
    return output;
  }

  if (options.action === "query") {
    const path = String(inputs.path ?? "").trim();
    if (!path) throw fail("There is no path.", "Type one, such as //book/title.");
    const found = select(document, path);
    const lines: string[] = [];
    let length = 0;
    for (const item of found) {
      const line = typeof item === "string" ? item : write(item, indent, comments, 0).join("\n");
      length += line.length;
      if (length > LONGEST) throw new ToolError("too_large", "The matches are too long to show.", { fix: "Narrow the path." });
      lines.push(line);
    }
    return textOutput(lines.join("\n"), [count(found.length, "match", "matches")]);
  }

  const minify = options.action === "minify";
  const output = document.children.flatMap((node) => write(node, minify ? "" : indent, comments, 0)).join(minify ? "" : "\n");
  const facts = minify
    ? [`${byteLength(xml).toLocaleString("en")} to ${count(byteLength(output), "byte")}`]
    : [count(output.split("\n").length, "line")];
  return textOutput(output, facts);
};
