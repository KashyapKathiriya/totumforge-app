import { XMLParser, XMLValidator } from "fast-xml-parser";
import { ToolError, type RunTool } from "../../core/contract";
import { byteLength, textOutput } from "../../core/text";
import { encodeBase64 } from "../../core/base64";

interface Element {
  name: string;
  attributes: [string, string][];
  children: (Element | string)[];
}
const MAX = 2 * 1024 ** 2;
const invalid = (message: string, at?: { line: number; column: number }) =>
  new ToolError("invalid_input", message, { fix: "Paste a whole SVG file, from <svg to </svg>.", at });

type Raw = Record<string, unknown>;
const toElement = (node: Raw): Element | string | null => {
  if ("#text" in node) return String(node["#text"]);
  if ("#cdata" in node) return (node["#cdata"] as Raw[]).map((part) => String(part["#text"])).join("");
  const name = Object.keys(node).find((key) => key !== ":@")!;
  if (name.startsWith("?") || name.startsWith("!")) return null;
  return {
    name,
    attributes: Object.entries((node[":@"] ?? {}) as Record<string, string>),
    children: (node[name] as Raw[]).map(toElement).filter((child) => child !== null),
  };
};

function parse(text: string): Element {
  if (text.length > MAX) throw new ToolError("too_large", "The SVG is over 2 MB.", { fix: "Simplify it in a drawing program first." });
  // A DOCTYPE can define entities that grow without end.
  const source = text.replace(/<!DOCTYPE[^>[]*(\[[^\]]*\])?\s*>/i, "").trim();
  if (!source) throw invalid("There is no SVG yet.");
  const checked = XMLValidator.validate(source);
  if (checked !== true) throw invalid(`This is not well-formed XML: ${checked.err.msg}`, { line: checked.err.line, column: checked.err.col });
  const parser = new XMLParser({
    preserveOrder: true,
    ignoreAttributes: false,
    attributeNamePrefix: "",
    parseTagValue: false,
    parseAttributeValue: false,
    trimValues: false,
    cdataPropName: "#cdata",
  });
  const root = (parser.parse(source) as Raw[]).map(toElement).find((node) => typeof node === "object" && node?.name === "svg");
  if (!root || typeof root === "string") throw invalid("There is no <svg> element.");
  return root;
}

/** Space between words counts inside a drawn text, but not around it. Elsewhere it only lays out the file. */
function tidyText(element: Element): (Element | string)[] {
  const words = /^(text|tspan|textPath|a)$/.test(element.name);
  const kept = element.children.map((child) => (typeof child !== "string" ? child : words ? child.replace(/\s+/g, " ") : child.trim()));
  if (element.name === "text") {
    const last = kept.length - 1;
    if (typeof kept[0] === "string") kept[0] = kept[0].trimStart();
    if (typeof kept[last] === "string") kept[last] = kept[last].trimEnd();
  }
  // A link outside a text has only shapes in it, with line breaks between them.
  const blank = element.name === "a" && kept.every((child) => typeof child !== "string" || !child.trim());
  return kept.filter((child) => child !== "" && !(blank && typeof child === "string"));
}

/** Editors leave their own data behind. Scripts and event handlers have no place in an icon. */
function clean(element: Element): Element {
  return {
    name: element.name,
    attributes: element.attributes
      .filter(([name]) => !/^on/i.test(name) && !/^(inkscape|sodipodi|sketch|data-name|xmlns:(?!xlink))/.test(name) && name !== "version")
      // XML reads a line break in an attribute as a space.
      .map(([name, value]) => [name, value.replace(/\s*[\r\n]\s*/g, " ").trim()]),
    children: tidyText(element)
      .filter((child) => typeof child === "string" || !/^(script|metadata|sodipodi:|inkscape:)/.test(child.name))
      .map((child) => (typeof child === "string" ? child : clean(child))),
  };
}

const camel = (name: string) => name.replace(/[-:]([a-z])/g, (_, letter: string) => letter.toUpperCase());
const jsxName = (name: string) => (name === "class" ? "className" : name === "for" ? "htmlFor" : /^(data|aria)-/.test(name) ? name : camel(name));

function styleObject(css: string): string {
  const pairs = css
    .split(/;(?![^(]*\))/)
    .map((rule) => rule.split(/:(.*)/s).map((part) => part?.trim()))
    .filter(([property, value]) => property && value)
    .map(([property, value]) => {
      const key = property.startsWith("--") ? JSON.stringify(property) : camel(property.toLowerCase().replace(/^-ms-/, "ms-"));
      return `${key}: ${JSON.stringify(value)}`;
    });
  return `{{ ${pairs.join(", ")} }}`;
}

const xmlText = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const xmlAttribute = (text: string) => xmlText(text).replace(/"/g, "&quot;");

function write(element: Element, style: "xml" | "jsx" | "vue", indent: string, extra = ""): string {
  const attributes = element.attributes.map(([name, value]) => {
    if (style !== "jsx") return ` ${name}="${xmlAttribute(value)}"`;
    if (name === "style") return ` style=${styleObject(value)}`;
    // A quoted JSX attribute cannot hold a quote, so those are written as expressions.
    return ` ${jsxName(name)}=${/["\\\n]|&[#\w]+;/.test(value) ? `{${JSON.stringify(value)}}` : `"${value}"`}`;
  });
  // Vue does not allow a style tag in a template.
  const name = style === "vue" && element.name === "style" ? "component" : element.name;
  const is = name === element.name ? "" : ' is="style"';
  const open = `${indent}<${name}${is}${attributes.join("")}${extra}`;
  if (!element.children.length) return `${open} />`;
  // A line break in front of a word would show as a space.
  if (style !== "jsx" && element.name !== "style" && element.children.some((child) => typeof child === "string"))
    return `${open}>${element.children.map((child) => (typeof child === "string" ? xmlText(child) : write(child, style, ""))).join("")}</${name}>`;
  const inner = element.children.map((child) => {
    if (typeof child !== "string") return write(child, style, `${indent}  `);
    if (style === "jsx") return `${indent}  {${JSON.stringify(child)}}`;
    return `${indent}  ${xmlText(style === "xml" ? child.replace(/\s*\n\s*/g, " ") : child)}`;
  });
  return `${open}>\n${inner.join("\n")}\n${indent}</${name}>`;
}

const pascal = (name: string) => {
  const joined = name.replace(/[^A-Za-z0-9]+(.)?/g, (_, next?: string) => (next ?? "").toUpperCase());
  return /^[A-Za-z]/.test(joined) ? joined[0].toUpperCase() + joined.slice(1) : `Icon${joined}`;
};

export const run: RunTool = (inputs, options) => {
  const root = clean(parse(String(inputs.svg ?? "")));
  const has = (name: string) => root.attributes.some(([key]) => key === name);
  const get = (name: string) => root.attributes.find(([key]) => key === name)?.[1];
  if (!has("xmlns")) root.attributes.unshift(["xmlns", "http://www.w3.org/2000/svg"]);
  const name = pascal(String(options.name).trim() || "Icon");
  const size = parseFloat(get("width") ?? get("viewBox")?.split(/[\s,]+/)[2] ?? "24") || 24;
  const height = parseFloat(get("height") ?? get("viewBox")?.split(/[\s,]+/)[3] ?? String(size)) || size;
  const finish = (value: string, kind: string) => textOutput(value, [kind, `${byteLength(value).toLocaleString("en")} bytes`]);

  if (options.to === "react") {
    const typed = Boolean(options.typescript);
    const signature = typed ? `props: SVGProps<SVGSVGElement>` : "props";
    const head = typed ? `import type { SVGProps } from "react";\n\n` : "";
    return finish(
      `${head}export default function ${name}(${signature}) {\n  return (\n${write(root, "jsx", "    ", " {...props}")}\n  );\n}\n`,
      "React",
    );
  }
  if (options.to === "vue") {
    const script = `<script setup${options.typescript ? ' lang="ts"' : ""}>\ndefineOptions({ name: "${name}" });\n</script>\n\n`;
    return finish(`${script}<template>\n${write(root, "vue", "  ")}\n</template>\n`, "Vue");
  }
  const compact = write(root, "xml", "")
    .replace(/>\n\s*</g, "><")
    .replace(/\n\s*/g, "");
  const url =
    options.encoding === "base64"
      ? `data:image/svg+xml;base64,${encodeBase64(new TextEncoder().encode(compact))}`
      : // Only the characters that break a URL or a quoted CSS string are escaped, which keeps it short.
        `data:image/svg+xml,${compact.replace(/"/g, "'").replace(/[%#<>{}|\\^`\r\n]/g, (c) => encodeURIComponent(c))}`;
  if (options.to === "url") return { ...finish(url, "Data URL"), wrap: true };
  const selector = name.replace(/([a-z\d])([A-Z])/g, "$1-$2").toLowerCase();
  return {
    ...finish(
      `.${selector} {\n  width: ${size}px;\n  height: ${height}px;\n  background-image: url("${url}");\n  background-repeat: no-repeat;\n  background-size: contain;\n}\n`,
      "CSS",
    ),
    wrap: true,
  };
};
