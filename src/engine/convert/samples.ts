/** A small file of each format, made by the converter's own writers, so that nothing is downloaded. */
import { zipSync, strToU8 } from "fflate";
import type { EngineFile } from "../core/contract";
import type { Block } from "../core/html-blocks";
import { getFormat } from "./formats";
import { mobi } from "./mobi-sample";
import type { Feature, Settings, Sheet } from "./hubs";

const settings = (): Settings => ({
  quality: 90,
  background: "#ffffff",
  password: "",
  dpi: 96,
  paper: [595.28, 841.89],
  header: true,
  signal: new AbortController().signal,
  progress: () => {},
  notes: new Set(),
});

const words = (text: string) => [{ text }];
const DOCUMENT: Block[] = [
  { type: "heading", level: 1, spans: words("Workshop plan") },
  { type: "paragraph", quote: 0, spans: [{ text: "Build a " }, { text: "bench", b: true }, { text: " this week." }] },
  { type: "item", quote: 0, depth: 0, marker: "•", spans: words("Buy oak") },
  { type: "item", quote: 0, depth: 0, marker: "•", spans: words("Sharpen the chisels") },
  {
    type: "table",
    header: true,
    rows: [
      [words("Part"), words("Length")],
      [words("Leg"), words("720")],
      [words("Top"), words("1500")],
    ],
  },
];

const table = (name: string, ...rows: (string | number)[][]): Sheet[] => [{ name, rows }];
const PARTS = table("Parts", ["part", "length", "count"], ["Leg", 720, 4], ["Top", 1500, 1]);
const DATA = { parts: [{ part: "Leg", length: 720, spare: false }, { part: "Top", length: 1500, spare: true }] };

const PLACES: Feature[] = [
  { kind: "point", path: [[-0.1276, 51.5072]], properties: { name: "London" } },
  { kind: "line", path: [[-0.1276, 51.5072], [2.3522, 48.8566]], properties: { name: "To Paris" } },
];

const CUES = [
  { start: 1, end: 3.5, text: "Measure twice." },
  { start: 4, end: 6, text: "Cut once." },
];

/** A scene with a see-through corner. */
async function picture(to: string) {
  const canvas = new OffscreenCanvas(640, 420);
  const c = canvas.getContext("2d")!;
  c.fillStyle = "#e9ddcc";
  c.fillRect(0, 0, 640, 300);
  c.fillStyle = "#8a5a34";
  c.fillRect(0, 300, 640, 120);
  c.fillStyle = "#5d7f86";
  c.fillRect(90, 140, 130, 160);
  c.fillStyle = "#b4634a";
  c.beginPath();
  c.arc(440, 220, 80, 0, Math.PI * 2);
  c.fill();
  c.clearRect(560, 0, 80, 80);
  const io = await import("./io/image");
  const one = { name: "scene", canvas };
  return to === "pdf" ? io.writePdf([one], settings()) : io.write(one, to, settings());
}

/** Some targets need columns of their own, such as a latitude for a map. */
const NEEDS: Record<string, Sheet[]> = {
  geojson: table("Places", ["name", "latitude", "longitude"], ["London", 51.5072, -0.1276], ["Paris", 48.8566, 2.3522]),
  vcard: table("Contacts", ["Name", "Email", "Phone"], ["Ada Lovelace", "ada@example.com", "+44 20 7946 0000"], ["Alan Turing", "alan@example.com", ""]),
  ics: table("Events", ["Title", "Start", "End", "Location"], ["Planing day", "2026-03-09 10:00", "2026-03-09 12:00", "Workshop"]),
};
NEEDS.kml = NEEDS.gpx = NEEDS.geojson;

const PIXEL = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/iZk9HQAAAABJRU5ErkJggg==";

async function body(id: string, to: string): Promise<BlobPart | null> {
  const format = getFormat(id)!;
  // Nothing here can make a RAR archive.
  if (id === "avif" || id === "heic" || id === "cbr") return null;
  if (id === "mobi" || id === "azw3") return mobi("<html><body><h1>Workshop plan</h1><p>Build a <b>bench</b> this week.</p><table><tr><th>Part</th><th>Length</th></tr><tr><td>Leg</td><td>720</td></tr></table></body></html>");
  if (id === "djvu") return (await import("./djvu-sample")).djvuSample();
  if (format.hub === "image") return picture(id);
  // A comic is made of pictures, so its source needs one.
  const blocks: Block[] = id === "cbz" || to === "cbz" ? [...DOCUMENT, { type: "image", src: PIXEL, alt: "" }] : DOCUMENT;
  if (format.hub === "document") return (await import("./io/document")).write(blocks, id, "Workshop plan", settings());
  if (format.hub === "table") {
    const sheets = NEEDS[id] ?? NEEDS[to] ?? PARTS;
    return (await import("./io/table")).write(sheets, id, "parts", settings())[0].body;
  }
  if (format.hub === "data") {
    // INI has sections and names, but no lists.
    const value = id === "ini" ? { bench: { wood: "oak", legs: 4 } } : id === "ndjson" ? DATA.parts : DATA;
    return (await import("./io/data")).write(value, id, settings());
  }
  if (format.hub === "cues") return (await import("./io/cues")).write(CUES, id);
  if (format.hub === "geo") return (await import("./io/geo")).write(PLACES, id);
  const entries = [
    { path: "plan.txt", bytes: strToU8("Build a bench.\n") as Uint8Array<ArrayBuffer> },
    { path: "parts/list.csv", bytes: strToU8("part,length\nLeg,720\n") as Uint8Array<ArrayBuffer> },
  ];
  if (id === "zip") return zipSync(Object.fromEntries(entries.map((entry) => [entry.path, entry.bytes]))) as Uint8Array<ArrayBuffer>;
  return (await import("./io/archive")).write(entries, id);
}

/** None for the formats a browser cannot write. */
export async function sampleOf(id: string, to = ""): Promise<EngineFile[]> {
  const format = getFormat(id)!;
  const content = await body(id, to);
  if (content === null) return [];
  const stem = format.hub === "image" ? "scene" : format.id === "vcard" ? "contacts" : "sample";
  return [{ name: `${stem}.${format.extensions[0]}`, blob: new Blob([content], { type: format.mime }), type: format.mime }];
}
