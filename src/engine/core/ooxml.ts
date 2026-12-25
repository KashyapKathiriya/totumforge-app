/** Reads the ZIP of XML files inside Word, Excel, PowerPoint and EPUB files, with limits. */
import { XMLParser } from "fast-xml-parser";
import { openArchive, tooBig, type ArchiveEntry } from "./archive";
import { ToolError, type EngineFile } from "./contract";

export interface XmlNode {
  /** Name without its prefix. Empty for text. */
  name: string;
  attrs: Record<string, string>;
  children: XmlNode[];
  text: string;
}

const parser = new XMLParser({
  preserveOrder: true,
  ignoreAttributes: false,
  attributeNamePrefix: "",
  trimValues: false,
  parseTagValue: false,
  parseAttributeValue: false,
  processEntities: true,
  htmlEntities: true,
});

type Raw = Record<string, unknown>;
function convert(raw: Raw[], depth: number): XmlNode[] {
  if (depth > 300) return [];
  return raw.flatMap((item): XmlNode[] => {
    if ("#text" in item) return [{ name: "", attrs: {}, children: [], text: String(item["#text"]) }];
    const tag = Object.keys(item).find((key) => key !== ":@");
    if (!tag || tag.startsWith("?")) return [];
    const attrs: Record<string, string> = {};
    for (const [key, value] of Object.entries((item[":@"] as Raw) ?? {})) {
      // "r:id" and "id" mean different things, so prefixed names keep theirs.
      attrs[key] = String(value);
    }
    return [{ name: tag.replace(/^[^:]+:/, ""), attrs, children: convert(item[tag] as Raw[], depth + 1), text: "" }];
  });
}

export function parseXml(text: string): XmlNode {
  return { name: "#root", attrs: {}, children: convert(parser.parse(text) as Raw[], 0), text: "" };
}

export const child = (node: XmlNode | undefined, ...names: string[]): XmlNode | undefined =>
  names.reduce<XmlNode | undefined>((at, name) => at?.children.find((c) => c.name === name), node);
export const children = (node: XmlNode | undefined, name: string) => node?.children.filter((c) => c.name === name) ?? [];
export function descendants(node: XmlNode | undefined, name: string, found: XmlNode[] = []): XmlNode[] {
  for (const c of node?.children ?? []) {
    if (c.name === name) found.push(c);
    descendants(c, name, found);
  }
  return found;
}
export const textOf = (node: XmlNode | undefined): string => (!node ? "" : node.name ? node.children.map(textOf).join("") : node.text);

export interface Package {
  has: (path: string) => boolean;
  bytes: (path: string) => Promise<Uint8Array<ArrayBuffer> | undefined>;
  text: (path: string) => Promise<string | undefined>;
  xml: (path: string) => Promise<XmlNode | undefined>;
  /** Relationship id to the path it points at, for one part. Outside links keep their address. */
  rels: (part: string) => Promise<Map<string, { target: string; type: string; external: boolean }>>;
  paths: string[];
}

/** Joins a relative path to the folder of a part. */
export function resolvePath(from: string, target: string): string {
  const parts = target.startsWith("/") ? [] : from.split("/").slice(0, -1);
  for (const part of target.split("/")) {
    if (part === "..") parts.pop();
    else if (part && part !== ".") parts.push(part);
  }
  return parts.join("/");
}

const MOST_XML = 40 * 1024 ** 2;

export async function openPackage({ name, blob }: EngineFile, fix: string): Promise<Package> {
  const wrong = () => new ToolError("unsupported_format", `${name} is not a file this tool reads.`, { fix });
  const head = new Uint8Array(await blob.slice(0, 4).arrayBuffer());
  if (head[0] !== 0x50 || head[1] !== 0x4b) throw wrong();
  const archive = await openArchive(blob, name);
  const entries = new Map<string, ArchiveEntry>(archive.entries.map((entry) => [entry.path, entry]));
  let total = 0;
  const bytes = async (path: string) => {
    const entry = entries.get(path);
    if (!entry) return undefined;
    total += entry.size;
    if (total > 300 * 1024 ** 2) throw tooBig(`${name} unpacks to more than 300 MB.`);
    return entry.read();
  };
  const text = async (path: string) => {
    if ((entries.get(path)?.size ?? 0) > MOST_XML) throw tooBig(`A part of ${name} is over 40 MB.`);
    const found = await bytes(path);
    if (!found) return undefined;
    const utf16 = found[0] === 0xff && found[1] === 0xfe ? "utf-16le" : found[0] === 0xfe && found[1] === 0xff ? "utf-16be" : "utf-8";
    return new TextDecoder(utf16).decode(found);
  };
  const xml = async (path: string) => {
    const found = await text(path);
    if (found === undefined) return undefined;
    try {
      // Document type declarations could define entities that grow without end.
      return parseXml(found.replace(/<!DOCTYPE[^[>]*(\[[\s\S]*?\])?\s*>/i, ""));
    } catch (error) {
      throw new ToolError("invalid_input", `${name} holds XML that cannot be read.`, {
        fix: "Open it in its program, save a new copy and add that one.",
        details: error instanceof Error ? error.message : undefined,
      });
    }
  };
  const rels = async (part: string) => {
    const at = part.split("/");
    const file = at.pop()!;
    const root = await xml([...at, "_rels", `${file}.rels`].join("/"));
    return new Map(
      children(child(root, "Relationships"), "Relationship").map(({ attrs }) => {
        const external = attrs.TargetMode === "External";
        return [attrs.Id, { target: external ? attrs.Target : resolvePath(part, attrs.Target), type: attrs.Type ?? "", external }];
      }),
    );
  };
  return { has: (path) => entries.has(path), bytes, text, xml, rels, paths: [...entries.keys()] };
}

export const dataUrl = (bytes: Uint8Array, type: string) => {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return `data:${type};base64,${btoa(binary)}`;
};
