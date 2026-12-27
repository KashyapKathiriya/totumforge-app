import { ToolError, type RunTool } from "../../core/contract";
import { CODES } from "../../core/html-names";
import { count, textOutput } from "../../core/text";
import { ATTRIBUTES, BOOLEANS, ELEMENTS, EVENTS, HYPHENATED, INLINE, NUMERIC } from "./names";
import { parse, type Element, type Node } from "./parse";

const LONGEST = 1_000_000;
const WIDTH = 80;

/** In HTML the codes 128 to 159 mean the characters that Windows keeps there, such as &#146; for ’. */
const windows = (code: number) =>
  code >= 128 && code < 160 ? new TextDecoder("windows-1252").decode(Uint8Array.of(code)) : String.fromCodePoint(code);
/** Only for text that ends up inside a JavaScript string, where JSX no longer reads references. */
const decode = (text: string) =>
  text.replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (whole, body: string) => {
    const code = body[0] !== "#" ? CODES.get(body) : body[1].toLowerCase() === "x" ? parseInt(body.slice(2), 16) : Number(body.slice(1));
    return code !== undefined && code <= 0x10ffff ? windows(code) : whole;
  });
/** JSX reads other references itself, but takes these codes as invisible control characters. */
const readable = (text: string) => text.replace(/&#(?:x[89][\da-f]|1[2-5]\d);/gi, (whole) => (/^&#12[0-7]/.test(whole) ? whole : decode(whole)));

interface Notes {
  handlers: number;
  dropped: number;
  important: number;
}

const camel = (name: string) => name.replace(/[-:](\w)/g, (_, c: string) => c.toUpperCase());

/** Splits on a character that is not inside quotes or brackets. */
function split(text: string, at: string): string[] {
  const parts = [""];
  let quote = "";
  let depth = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === "\\") {
      parts[parts.length - 1] += c + (text[++i] ?? "");
      continue;
    }
    if (quote) quote = c === quote ? "" : quote;
    else if (c === '"' || c === "'") quote = c;
    else if (c === "(") depth++;
    else if (c === ")") depth--;
    else if (c === at && depth <= 0) {
      parts.push("");
      continue;
    }
    parts[parts.length - 1] += c;
  }
  return parts;
}

function style(text: string, notes: Notes): string {
  const entries = new Map<string, string>();
  for (const declaration of split(text.replace(/\/\*[\s\S]*?\*\//g, ""), ";")) {
    const colon = declaration.indexOf(":");
    if (colon < 0) continue;
    const property = declaration.slice(0, colon).trim();
    let value = declaration.slice(colon + 1).trim();
    if (!property || !value) continue;
    // React ignores a value that carries !important.
    if (/!\s*important$/i.test(value)) {
      value = value.replace(/\s*!\s*important$/i, "");
      notes.important++;
    }
    const lower = property.toLowerCase();
    const key = property.startsWith("--") ? JSON.stringify(property) : camel(lower.replace(/^-ms-/, "ms-"));
    entries.set(/^[$\w]+$|^"/.test(key) ? key : JSON.stringify(key), JSON.stringify(value));
  }
  return `{{ ${[...entries].map(([k, v]) => `${k}: ${v}`).join(", ")} }}`.replace("{{  }}", "{{}}");
}

/** A quoted attribute, or a string in braces when the text holds a double quote. */
const literal = (value: string) => (value.includes('"') ? `{${JSON.stringify(decode(value))}}` : `"${readable(value)}"`);

function attributes(element: Element, tag: string, notes: Notes, extra: string[]): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  const type = element.attributes.find(([n]) => n.toLowerCase() === "type")?.[1]?.toLowerCase() ?? "text";
  for (const [raw, value] of element.attributes) {
    const lower = raw.toLowerCase();
    if (seen.has(lower)) continue;
    seen.add(lower);
    let name: string;
    if (/^(data|aria)-[\w.-]+$/.test(lower)) name = lower;
    else if (lower.startsWith("on") && EVENTS.has(lower === "ondblclick" ? "ondoubleclick" : lower)) {
      name = lower === "ondblclick" ? "onDoubleClick" : EVENTS.get(lower)!;
      if (value) {
        notes.handlers++;
        const code = decode(value).trim();
        // A line break keeps a trailing comment from swallowing the closing braces.
        out.push(`${name}={() => { ${code}${code.includes("//") ? "\n" : " "}}}`);
      }
      continue;
    } else if (lower === "class") name = "className";
    else if (lower === "for") name = "htmlFor";
    else if (lower === "accept-charset") name = "acceptCharset";
    else if (lower === "http-equiv") name = "httpEquiv";
    else if (lower === "selected" && tag === "option") continue;
    else if (
      lower === "value" &&
      (tag === "select" || tag === "textarea" || (tag === "input" && !/^(button|submit|reset|hidden|checkbox|radio|image)$/.test(type)))
    )
      name = "defaultValue";
    else if (lower === "checked" && tag === "input") name = "defaultChecked";
    else if (HYPHENATED.has(lower) || /^(xlink|xml):[a-z]+$/.test(lower) || lower === "xmlns:xlink") name = camel(lower);
    else name = ATTRIBUTES.get(lower) ?? (/^[a-z_][\w-]*$/i.test(raw) ? (/[A-Z]/.test(raw) && raw !== raw.toUpperCase() ? raw : lower) : "");
    if (!name) {
      notes.dropped++;
      continue;
    }
    if (name === "style") out.push(`style=${style(decode(value ?? ""), notes)}`);
    else if (BOOLEANS.has(lower) && (value === null || value === "" || value.toLowerCase() === lower)) out.push(name);
    else if (value === null) out.push(name.startsWith("data-") || name.startsWith("aria-") ? `${name}="true"` : `${name}=""`);
    else if (NUMERIC.has(lower) && /^-?\d{1,9}$/.test(value.trim())) out.push(`${name}={${Number(value)}}`);
    else out.push(`${name}=${literal(value)}`);
  }
  return [...out, ...extra];
}

/** The values of the options marked as selected, for React's defaultValue on the select. */
function selected(element: Element): string[] {
  return element.children.flatMap((child) => {
    if (child.type !== "element") return [];
    const tag = child.name.toLowerCase();
    if (tag !== "option") return selected(child);
    if (!child.attributes.some(([n]) => n.toLowerCase() === "selected")) return [];
    const value = child.attributes.find(([n]) => n.toLowerCase() === "value")?.[1];
    const text = child.children.map((c) => (c.type === "text" ? c.value : "")).join("");
    return [decode(value ?? text.trim().replace(/\s+/g, " "))];
  });
}

const escapeText = (text: string) => readable(text).replace(/[{}<>]/g, (c) => (c === "<" ? "&lt;" : c === ">" ? "&gt;" : `{"${c}"}`));

/** One thing to print. "glue" says whether a space in the source must survive before it. */
interface Piece {
  text: string;
  space: boolean;
  inline: boolean;
}

function element(node: Element, notes: Notes, svg: boolean, pre: boolean): string {
  const lower = node.name.toLowerCase();
  const inside = svg || lower === "svg";
  const name = inside ? (ELEMENTS.get(lower) ?? (/[A-Z]/.test(node.name) && node.name !== node.name.toUpperCase() ? node.name : lower)) : lower;
  if (!/^[A-Za-z][\w-]*$/.test(name)) {
    notes.dropped++;
    return lay(node.children, notes, inside, pre, false);
  }
  const extra: string[] = [];
  let children = node.children;
  const preformatted = pre || lower === "pre";
  if (lower === "textarea" || lower === "script" || lower === "style") {
    const raw = children.map((c) => (c.type === "text" ? c.value : "")).join("");
    children = [];
    if (raw.trim()) {
      if (lower === "textarea") extra.push(`defaultValue={${JSON.stringify(decode(raw.replace(/^\r?\n/, "")))}}`);
      else children = [{ type: "text", value: raw }];
    }
  }
  // HTML drops a line break right after <pre>.
  if (lower === "pre" && children[0]?.type === "text")
    children = [{ type: "text", value: children[0].value.replace(/^\r?\n/, "") } as Node, ...children.slice(1)].filter(
      (child) => child.type !== "text" || child.value,
    );
  if (lower === "select") {
    const values = selected(node);
    const multiple = node.attributes.some(([n]) => n.toLowerCase() === "multiple");
    if (values.length) extra.push(`defaultValue={${JSON.stringify(multiple ? values : values.at(-1))}}`);
  }
  const written = attributes(node, lower, notes, extra);
  const open = `<${[name, ...written].join(" ")}`;
  let body: string;
  if (lower === "script" || lower === "style")
    body = children.length ? `{${JSON.stringify(children.map((c) => (c.type === "text" ? c.value : "")).join(""))}}` : "";
  else body = lay(children, notes, inside && lower !== "foreignobject", preformatted, INLINE.has(lower));
  if (!body) return `${open} />`;
  const oneLine = `${open}>${body}</${name}>`;
  if (!body.includes("\n") && oneLine.length <= WIDTH) return oneLine;
  // A long tag gets one attribute on each line.
  const head = open.length > WIDTH && written.length > 1 ? `<${name}\n${written.map((a) => `  ${a}`).join("\n")}\n>` : `${open}>`;
  return `${head}\n${indent(body)}\n</${name}>`;
}

// Only lines that start a piece of JSX are moved. Strings keep their line breaks as \n, so they are safe.
const indent = (text: string) => text.replace(/^(?=.)/gm, "  ");

/** Joins the children, keeping the spaces that a browser would show. */
function lay(nodes: Node[], notes: Notes, svg: boolean, pre: boolean, inlineParent: boolean): string {
  const pieces: Piece[] = [];
  let space = false;
  for (const node of nodes) {
    if (node.type === "comment") pieces.push({ text: `{/* ${node.value.trim().replace(/\*\//g, "* /")} */}`, space: false, inline: false });
    else if (node.type === "element") {
      pieces.push({ text: element(node, notes, svg, pre), space, inline: INLINE.has(node.name.toLowerCase()) });
      space = false;
    } else if (pre) pieces.push({ text: `{${JSON.stringify(decode(node.value))}}`, space: false, inline: true });
    else {
      // Only HTML white space. A non-breaking space is text.
      const words = node.value.replace(/[ \t\r\n\f]+/g, " ");
      const text = words.replace(/^ | $/g, "");
      if (!text) {
        space = true;
        continue;
      }
      pieces.push({ text: escapeText(text), space: space || words.startsWith(" "), inline: true });
      space = words.endsWith(" ");
    }
  }
  if (!pieces.length) return space && inlineParent ? '{" "}' : "";

  const gaps = pieces.map((piece, i) => {
    if (i === 0) return piece.space && inlineParent;
    return piece.space && (piece.inline || pieces[i - 1].inline);
  });
  const tail = space && inlineParent;
  // Text and inline elements stay on one line when they fit.
  if (pre || pieces.every((p) => p.inline && !p.text.includes("\n"))) {
    const line = pieces.map((p, i) => (gaps[i] ? (i === 0 ? '{" "}' : " ") : "") + p.text).join("") + (tail ? '{" "}' : "");
    if (pre || line.length <= WIDTH) return line;
  }
  const lines = pieces.map((p, i) => (gaps[i] ? `{" "}\n${p.text}` : p.text));
  if (tail) lines.push('{" "}');
  return lines.join("\n");
}

export const run: RunTool = (inputs, options) => {
  const html = String(inputs.html ?? "").trim();
  if (!html) throw new ToolError("invalid_input", "There is no HTML.", { fix: 'Paste some markup, such as <div class="card">Hi</div>.' });
  if (html.length > LONGEST)
    throw new ToolError("too_large", "This is too much markup.", { fix: "Convert one part at a time, up to one million characters." });
  if (!/<[A-Za-z!]/.test(html)) throw new ToolError("invalid_input", "There are no tags here.", { fix: "Paste HTML or SVG markup." });
  const { nodes, unclosed, tooDeep } = parse(html);
  if (tooDeep) throw new ToolError("too_large", "The elements are nested too deeply.", { fix: "Use fewer than 500 levels." });

  const notes: Notes = { handlers: 0, dropped: 0, important: 0 };
  const roots = nodes.filter((n) => n.type !== "text" || n.value.trim());
  if (!roots.some((n) => n.type === "element"))
    throw new ToolError("invalid_input", "There are no elements to convert.", { fix: "Paste HTML or SVG markup." });
  let jsx = lay(roots, notes, false, false, false);
  // JSX needs a single root.
  if (roots.length > 1) jsx = `<>\n${indent(jsx)}\n</>`;
  if (options.component) jsx = `export default function Component() {\n  return (\n${indent(indent(jsx))}\n  );\n}`;
  if (jsx.length > 5_000_000) throw new ToolError("too_large", "The result is too long.", { fix: "Convert one part at a time." });

  const facts = [count(jsx.split("\n").length, "line")];
  if (notes.handlers) facts.push(`Check ${count(notes.handlers, "event handler")}`);
  if (notes.dropped) facts.push(`${count(notes.dropped, "name")} JSX cannot write left out`);
  if (notes.important) facts.push(`${notes.important} !important removed`);
  if (unclosed) facts.push(`${count(unclosed, "tag")} closed for you`);
  return textOutput(jsx, facts);
};
