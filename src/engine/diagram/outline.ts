/** Mind maps to and from the formats other programs read. */
import { XMLParser } from "fast-xml-parser";
import { XML_HEAD, xmlText } from "../core/xml-text";
import { cleanTree, newTopic, walk, type Topic } from "./tree";

export type MapFormat = "markdown" | "opml" | "freemind" | "mermaid" | "json";
export const MAP_FORMATS: { id: MapFormat; name: string; extension: string; type: string }[] = [
  { id: "markdown", name: "Markdown", extension: "md", type: "text/markdown" },
  { id: "opml", name: "OPML", extension: "opml", type: "text/x-opml" },
  { id: "freemind", name: "FreeMind", extension: "mm", type: "application/x-freemind" },
  { id: "mermaid", name: "Mermaid", extension: "mmd", type: "text/vnd.mermaid" },
  { id: "json", name: "JSON", extension: "json", type: "application/json" },
];

const oneLine = (text: string) => text.replace(/\s*\n\s*/g, " ");

/** The root as a heading, and the branches as an indented list. */
export function toOutline(root: Topic): string {
  const lines = [`# ${oneLine(root.text)}`, ""];
  walk(root, (topic, _, depth) => {
    if (depth) lines.push(`${"  ".repeat(depth - 1)}- ${oneLine(topic.text)}`);
  });
  return `${lines.join("\n").trimEnd()}\n`;
}

/**
 * Reads headings, lists and plain indented lines. Headings nest by their level, and list items by
 * how far they are indented under the last heading.
 */
export function fromOutline(text: string): Topic | null {
  const top = newTopic("");
  const headings: { level: number; topic: Topic }[] = [{ level: 0, topic: top }];
  let indents: { indent: number; topic: Topic }[] = [];
  for (const line of text.replace(/\r\n?/g, "\n").split("\n")) {
    if (!line.trim() || /^\s*```/.test(line)) continue;
    const heading = /^(#{1,6})\s+(.*)$/.exec(line);
    if (heading) {
      const level = heading[1].length;
      while (headings.at(-1)!.level >= level) headings.pop();
      const topic = newTopic(heading[2].trim());
      headings.at(-1)!.topic.children.push(topic);
      headings.push({ level, topic });
      indents = [];
      continue;
    }
    const [, space, words] = /^(\s*)(?:[-*+]\s+|\d+[.)]\s+)?(.*)$/.exec(line)!;
    const indent = space.replace(/\t/g, "    ").length;
    while (indents.length && indents.at(-1)!.indent >= indent) indents.pop();
    const topic = newTopic(words.trim());
    (indents.at(-1)?.topic ?? headings.at(-1)!.topic).children.push(topic);
    indents.push({ indent, topic });
  }
  if (!top.children.length) return null;
  // One top line is the root. Several get a root of their own.
  return cleanTree(top.children.length === 1 ? top.children[0] : { ...top, text: "Mind map" });
}

interface XmlTopic {
  "@text"?: string;
  "@TEXT"?: string;
  "@title"?: string;
  "@FOLDED"?: string;
  outline?: XmlTopic[];
  node?: XmlTopic[];
}

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@",
  parseTagValue: false,
  parseAttributeValue: false,
  processEntities: true,
  isArray: (name) => name === "outline" || name === "node",
});

function fromXml(item: XmlTopic, child: "outline" | "node", depth = 0): Topic {
  const topic = newTopic(String(item["@text"] ?? item["@TEXT"] ?? item["@title"] ?? ""), depth < 30 ? (item[child] ?? []).map((one) => fromXml(one, child, depth + 1)) : []);
  if (item["@FOLDED"] === "true") topic.folded = true;
  return topic;
}

/** Reads any of the formats above, told apart by what is inside. */
export function readMap(text: string, name = ""): Topic | null {
  const body = text.replace(/^\uFEFF/, "").trim();
  if (!body) return null;
  if (body.startsWith("{")) {
    try {
      return cleanTree(JSON.parse(body));
    } catch {
      return null;
    }
  }
  if (body.startsWith("<")) {
    let root: { opml?: { head?: { title?: string }; body?: XmlTopic }; map?: XmlTopic };
    try {
      root = parser.parse(body.replace(/<!DOCTYPE[^[>]*(\[[\s\S]*?\])?\s*>/i, ""), true);
    } catch {
      return null;
    }
    if (root.map?.node?.[0]) return cleanTree(fromXml(root.map.node[0], "node"));
    const outlines = root.opml?.body?.outline;
    if (!outlines?.length) return null;
    const topics = outlines.map((one) => fromXml(one, "outline"));
    return cleanTree(topics.length === 1 ? topics[0] : newTopic(String(root.opml?.head?.title ?? "Mind map"), topics));
  }
  if (/^mindmap\b/.test(body)) {
    // The shape around a Mermaid topic, such as root((Name)), is not part of its words.
    const lines = body
      .split("\n")
      .slice(1)
      .map((line) => line.replace(/^(\s*)[\w-]*(\(\((.*)\)\)|\{\{(.*)\}\}|\[(.*)\]|\((.*)\)|\)\)(.*)\(\()\s*$/, (_, space: string, __, ...shapes: (string | undefined)[]) => space + (shapes.slice(0, 5).find((one) => one !== undefined) ?? "")));
    return fromOutline(lines.join("\n"));
  }
  return fromOutline(name.endsWith(".txt") ? body : text);
}

export function writeMap(root: Topic, format: MapFormat): string {
  if (format === "markdown") return toOutline(root);
  if (format === "json") return `${JSON.stringify(root, null, 2)}\n`;
  if (format === "mermaid") {
    const lines = ["mindmap"];
    walk(root, (topic, _, depth) => {
      // Brackets would be read as a shape.
      const words = oneLine(topic.text).replace(/[()[\]{}]/g, " ").trim() || "Topic";
      lines.push(`${"  ".repeat(depth + 1)}${depth ? words : `root((${words}))`}`);
    });
    return `${lines.join("\n")}\n`;
  }
  const attribute = (text: string) => xmlText(text).replace(/\n/g, "&#10;");
  if (format === "opml") {
    const out = (topic: Topic): string => `<outline text="${attribute(topic.text)}"${topic.children.length ? `>${topic.children.map(out).join("")}</outline>` : "/>"}`;
    return `${XML_HEAD}<opml version="2.0"><head><title>${xmlText(oneLine(root.text))}</title></head><body>${out(root)}</body></opml>\n`;
  }
  const out = (topic: Topic): string => `<node TEXT="${attribute(topic.text)}"${topic.folded ? ' FOLDED="true"' : ""}>${topic.children.map(out).join("")}</node>`;
  return `<map version="1.0.1">${out(root)}</map>\n`;
}
