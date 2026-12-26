import ExifReader from "exifreader";
import { XMLParser } from "fast-xml-parser";
import { ToolError, type FileItem, type RecordRow, type RunTool } from "../../core/contract";
import { formatBytes, sniffBytes } from "../../core/files";
import { count } from "../../core/text";

const MAX_BYTES = 100 * 1024 * 1024;
const MAX_ROWS = 400;
const GROUPS: [key: string, title: string][] = [
  ["file", "Image"],
  ["jfif", "JFIF"],
  ["pngFile", "PNG"],
  ["png", "PNG text"],
  ["pngText", "PNG text"],
  ["riff", "WebP"],
  ["gif", "GIF"],
  ["exif", "EXIF"],
  ["iptc", "IPTC"],
  ["icc", "Color profile"],
  ["makerNotes", "Maker note"],
];
/** These only point to other places in the file. */
const HIDDEN = /IFD Pointer|^MakerNote$|^(Thumbnail|Images)$/;

const short = (text: string) => (text.length > 300 ? `${text.slice(0, 300)}…` : text);

function describe(tag: unknown): string {
  if (typeof tag !== "object" || tag === null) return String(tag);
  if (Array.isArray(tag)) return tag.map(describe).join(", ");
  const { description, value } = tag as { description?: unknown; value?: unknown };
  return String(description ?? (Array.isArray(value) ? value.join(", ") : (value ?? "")));
}

/** XMP is XML inside the picture. Workers have no DOMParser, so it is read here. */
export function readXmp(bytes: Uint8Array): [string, string][] {
  const text = new TextDecoder().decode(bytes);
  const start = text.indexOf("<x:xmpmeta");
  const end = text.indexOf("</x:xmpmeta>", start);
  if (start < 0 || end < 0 || end - start > 1_000_000) return [];
  const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: "", parseTagValue: false, parseAttributeValue: false });
  let tree: unknown;
  try {
    tree = parser.parse(text.slice(start, end + 12));
  } catch {
    return [];
  }
  const rows: [string, string][] = [];
  const walk = (node: unknown, name: string) => {
    if (rows.length >= MAX_ROWS) return;
    if (Array.isArray(node)) node.forEach((item) => walk(item, name));
    else if (typeof node === "object" && node !== null)
      for (const [key, child] of Object.entries(node)) {
        if (/^(xmlns|xml:|x:xmptk|rdf:about|rdf:parseType)/.test(key)) continue;
        // These only wrap lists, so the name of the property stays.
        walk(child, /^(x:xmpmeta|rdf:|#text)/.test(key) ? name : name ? `${name} ${key}` : key);
      }
    else if (name && String(node) !== "") rows.push([name, String(node)]);
  };
  walk(tree, "");
  return rows;
}

export const run: RunTool = async (inputs) => {
  const [file] = inputs.files as FileItem[];
  if (file.blob.size > MAX_BYTES)
    throw new ToolError("too_large", `${file.name} is ${formatBytes(file.blob.size)}.`, { fix: "Use a file up to 100 MB." });
  const bytes = new Uint8Array(await file.blob.arrayBuffer());
  const type = sniffBytes(bytes);
  // TIFF has no entry in the shared list of types.
  const tiff = (bytes[0] === 0x49 && bytes[1] === 0x49 && bytes[2] === 42) || (bytes[0] === 0x4d && bytes[1] === 0x4d && bytes[3] === 42);
  if (!type.startsWith("image/") && !tiff)
    throw new ToolError("unsupported_format", `${file.name} is not a picture this tool reads.`, {
      fix: "Add a JPEG, PNG, WebP, HEIC or TIFF photo.",
    });

  let tags: Record<string, Record<string, unknown>>;
  try {
    // XMP is left out here and read by readXmp.
    tags = (await ExifReader.load(bytes.buffer, { expanded: true, excludeTags: { xmp: true } })) as unknown as typeof tags;
  } catch (error) {
    throw new ToolError("invalid_input", `${file.name} could not be read.`, {
      fix: "The file may be cut off or damaged. Try the original photo.",
      details: error instanceof Error ? error.message : undefined,
    });
  }

  const rows: RecordRow[] = [
    { label: "File", value: file.name },
    { label: "Type", value: type || "image/tiff" },
    { label: "Size", value: formatBytes(bytes.length) },
  ];
  const gps = tags.gps as { Latitude?: number; Longitude?: number; Altitude?: number } | undefined;
  const found: string[] = [];
  if (gps?.Latitude !== undefined && gps.Longitude !== undefined) {
    rows.push({ label: "GPS location", value: `${gps.Latitude.toFixed(6)}, ${gps.Longitude.toFixed(6)}`, note: "shows where", tone: "bad" });
    if (gps.Altitude !== undefined) rows.push({ label: "GPS altitude", value: `${gps.Altitude.toFixed(1)} m` });
    found.push("GPS");
  }
  for (const [key, title] of GROUPS) {
    const group = Object.entries(tags[key] ?? {}).filter(([name]) => !HIDDEN.test(name));
    for (const [name, tag] of group) {
      // Blank fields hold zero bytes, which would show as a row of boxes.
      const value = describe(tag).replace(/\0/g, "").trim();
      if (value) rows.push({ label: `${title}: ${name}`, value: short(value) });
    }
    if (group.length && ["exif", "iptc", "icc"].includes(key)) found.push(title);
  }
  const xmp = readXmp(bytes);
  if (xmp.length) found.push("XMP");
  for (const [name, value] of xmp) rows.push({ label: `XMP: ${name}`, value: short(value) });

  return {
    kind: "record",
    rows: rows.slice(0, MAX_ROWS),
    facts: [
      found.length ? `Found: ${found.join(", ")}` : "No EXIF, XMP, IPTC or color profile",
      rows.length > MAX_ROWS ? `First ${MAX_ROWS} of ${rows.length} rows` : count(rows.length, "row"),
    ],
  };
};
