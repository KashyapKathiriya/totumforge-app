import { XMLParser } from "fast-xml-parser";

export type Node = Record<string, unknown>;

const NAMED: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
export const decodeEntities = (text: string) =>
  text.replace(/&(#x[\da-fA-F]+|#\d+|amp|lt|gt|quot|apos);/g, (all, name: string) => {
    if (name[0] !== "#") return NAMED[name];
    const code = name[1] === "x" ? parseInt(name.slice(2), 16) : Number(name.slice(1));
    return code <= 0x10ffff ? String.fromCodePoint(code) : all;
  });

/** Every child is a list, so one child and many read the same way. Entities are decoded by us, without limits to trip over. */
const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@",
  removeNSPrefix: true,
  parseTagValue: false,
  parseAttributeValue: false,
  trimValues: false,
  processEntities: false,
  alwaysCreateTextNode: true,
  isArray: (_name, _path, _leaf, isAttribute) => !isAttribute,
});

export const parseXml = (text: string): Node => parser.parse(text) as Node;

export const children = (node: Node | undefined, name: string): Node[] => (node?.[name] as Node[] | undefined) ?? [];
export const child = (node: Node | undefined, name: string): Node | undefined => children(node, name)[0];
export const attribute = (node: Node | undefined, name: string): string | undefined => {
  const value = node?.[`@${name}`];
  return value === undefined ? undefined : decodeEntities(String(value));
};
export const textOf = (node: Node | undefined) => decodeEntities(String(node?.["#text"] ?? ""));
