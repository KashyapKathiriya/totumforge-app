/**
 * Which conversions exist, and how each is made: read into a hub, cross at most one bridge, write.
 * Plain data, so that a new format or bridge adds its whole family of routes at once.
 */
import { FORMATS, getFormat, type Format, type Hub } from "./formats";

export interface Route {
  from: Format;
  to: Format;
  /** The hub the file is read into. */
  read: Hub;
  /** The hub it is written from. A bridge lies between when the two differ. */
  write: Hub;
}

const ids = (list: string) => new Set(list.split(" "));

/** Crossings between hubs, with the formats each one makes sense for. */
const BRIDGES: { from: Hub; to: Hub; sources: Set<string>; targets: Set<string> }[] = [
  // The tables in a document.
  { from: "document", to: "table", sources: ids("word odt rtf powerpoint epub fb2 mobi azw3 markdown html pdf"), targets: ids("excel ods csv") },
  { from: "table", to: "document", sources: ids("excel ods csv tsv vcard ics"), targets: ids("pdf word html markdown odt") },
  { from: "table", to: "data", sources: ids("excel ods csv tsv vcard ics"), targets: ids("json yaml xml toml ndjson") },
  { from: "data", to: "table", sources: ids("json yaml xml toml ndjson"), targets: ids("excel ods csv tsv latex sql") },
  { from: "cues", to: "table", sources: ids("srt vtt ass sbv lrc"), targets: ids("csv excel") },
  { from: "geo", to: "table", sources: ids("geojson kml gpx"), targets: ids("csv excel") },
  { from: "table", to: "geo", sources: ids("csv excel"), targets: ids("geojson kml gpx") },
];

const IMAGE_TARGETS = ids("png jpg webp gif bmp tiff ico pdf");
/** Cue lists also read as running text. */
const CUE_TEXT = "text";

/** A comic is pictures, so it only goes where pages of pictures make sense, and only these make one. */
const COMICS = ids("cbz cbr");
const FROM_COMIC = ids("pdf epub cbz");
const TO_CBZ = ids("cbr pdf epub djvu");
/** The words that a DjVu book may carry under its pictures. */
const DJVU_TEXT = ids("text markdown html");

/** Which formats can be written from which, such as contacts only from a table of them. */
const ONLY_FROM: Record<string, Set<string>> = { vcard: ids("csv excel"), ics: ids("csv excel") };

export function routeBetween(fromId: string, toId: string): Route | null {
  const from = getFormat(fromId);
  const to = getFormat(toId);
  if (!from || !to || from === to || !from.read || !to.write) return null;
  if (ONLY_FROM[to.id] && !ONLY_FROM[to.id].has(from.id)) return null;
  const route = (read: Hub, write: Hub): Route => ({ from, to, read, write });
  if (COMICS.has(from.id) && !FROM_COMIC.has(to.id)) return null;
  if (to.id === "cbz" && !TO_CBZ.has(from.id)) return null;
  // The pages of a PDF, drawn, make a comic.
  if ((from.id === "pdf" || from.id === "djvu") && to.id === "cbz") return route("image", "image");
  // Scans have pictures first, but a book that has been through text recognition has words too.
  if (from.id === "djvu" && DJVU_TEXT.has(to.id)) return route("document", "document");
  // Pictures, including PDF pages, go to pictures.
  if ((from.hub === "image" || from.id === "pdf") && IMAGE_TARGETS.has(to.id) && (from.hub === "image" || to.hub === "image"))
    return route("image", "image");
  if (from.hub === "image") return null;
  if (to.hub === "image") return null;
  if (from.hub === "cues" && to.id === CUE_TEXT) return route("cues", "cues");
  if (from.hub === to.hub) return route(from.hub, to.hub);
  const bridge = BRIDGES.find((one) => one.from === from.hub && one.to === to.hub && one.sources.has(from.id) && one.targets.has(to.id));
  return bridge ? route(bridge.from, bridge.to) : null;
}

export const ROUTES: readonly Route[] = FORMATS.flatMap((from) => FORMATS.map((to) => routeBetween(from.id, to.id)).filter((route) => route !== null));

export const targetsOf = (fromId: string): Format[] => ROUTES.filter((route) => route.from.id === fromId).map((route) => route.to);

export const routeSlug = ({ from, to }: Route) => `${from.id}-to-${to.id}`;
