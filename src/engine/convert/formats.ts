/**
 * Every file format the converter knows, as plain data. Nothing here loads a library, so the
 * interface can read this list up front.
 */

/** The shape a file is read into. A writer takes one shape, so n formats need n readers and n writers, not n² converters. */
export type Hub = "document" | "table" | "data" | "image" | "cues" | "geo" | "archive";

export interface Format {
  id: string;
  /** As people say it, such as "Word". */
  name: string;
  /** The first is used for new files. */
  extensions: string[];
  mime: string;
  /** What an upload of this format is detected as. */
  accept: string[];
  /** Other words people search for. */
  words: string[];
  hub: Hub;
  read: boolean;
  write: boolean;
}

const OOXML = "application/vnd.openxmlformats-officedocument";
const ZIP = "application/zip";
const TEXT = "text/plain";

type Extra = Partial<Pick<Format, "words" | "read" | "write">>;
const format = (hub: Hub, id: string, name: string, extensions: string, mime: string, accept: string, extra: Extra = {}): Format => ({
  id,
  name,
  extensions: extensions.split(" "),
  mime,
  accept: accept.split(" "),
  words: [],
  hub,
  read: true,
  write: true,
  ...extra,
});

export const FORMATS: readonly Format[] = [
  format("document", "word", "Word", "docx", `${OOXML}.wordprocessingml.document`, ZIP, { words: ["docx", "doc", "ms word"] }),
  format("document", "odt", "ODT", "odt", "application/vnd.oasis.opendocument.text", ZIP, { words: ["opendocument", "libreoffice"] }),
  format("document", "rtf", "RTF", "rtf", "application/rtf", TEXT, { words: ["rich text"] }),
  format("document", "powerpoint", "PowerPoint", "pptx", `${OOXML}.presentationml.presentation`, ZIP, { words: ["pptx", "ppt", "slides"] }),
  format("document", "epub", "EPUB", "epub", "application/epub+zip", ZIP, { words: ["ebook", "book"] }),
  format("document", "fb2", "FB2", "fb2 fb2.zip", "application/x-fictionbook+xml", TEXT, { words: ["fictionbook", "ebook"] }),
  format("document", "mobi", "MOBI", "mobi prc", "application/x-mobipocket-ebook", "application/octet-stream", { words: ["kindle", "ebook"], write: false }),
  format("document", "azw3", "AZW3", "azw3 azw", "application/vnd.amazon.ebook", "application/octet-stream", { words: ["kindle", "kf8", "ebook"], write: false }),
  format("document", "cbz", "CBZ", "cbz", "application/vnd.comicbook+zip", ZIP, { words: ["comic", "manga"] }),
  format("document", "cbr", "CBR", "cbr", "application/vnd.comicbook-rar", "application/octet-stream", { words: ["comic", "manga", "rar"], write: false }),
  format("document", "markdown", "Markdown", "md markdown", "text/markdown", TEXT, { words: ["md"] }),
  format("document", "html", "HTML", "html htm", "text/html", TEXT, { words: ["web page"] }),
  format("document", "text", "Text", "txt", TEXT, TEXT, { words: ["txt", "plain text"] }),
  // PDF is both pages of text and pages of pictures. The planner picks by what comes out.
  format("document", "pdf", "PDF", "pdf", "application/pdf", "application/pdf"),

  format("table", "excel", "Excel", "xlsx", `${OOXML}.spreadsheetml.sheet`, ZIP, { words: ["xlsx", "xls", "spreadsheet"] }),
  format("table", "ods", "ODS", "ods", "application/vnd.oasis.opendocument.spreadsheet", ZIP, { words: ["opendocument spreadsheet", "calc"] }),
  format("table", "csv", "CSV", "csv", "text/csv", TEXT),
  format("table", "tsv", "TSV", "tsv tab", "text/tab-separated-values", TEXT, { words: ["tab separated"] }),
  format("table", "vcard", "vCard", "vcf", "text/vcard", TEXT, { words: ["vcf", "contacts"] }),
  format("table", "ics", "ICS", "ics", "text/calendar", TEXT, { words: ["ical", "calendar"] }),
  format("table", "latex", "LaTeX table", "tex", "application/x-tex", TEXT, { words: ["latex", "overleaf"], read: false }),
  format("table", "sql", "SQL", "sql", "application/sql", TEXT, { words: ["insert statements"], read: false }),

  format("data", "json", "JSON", "json", "application/json", TEXT),
  format("data", "yaml", "YAML", "yaml yml", "application/yaml", TEXT, { words: ["yml"] }),
  format("data", "toml", "TOML", "toml", "application/toml", TEXT),
  format("data", "xml", "XML", "xml", "application/xml", TEXT),
  format("data", "ini", "INI", "ini cfg conf", TEXT, TEXT, { words: ["config file"] }),
  format("data", "ndjson", "NDJSON", "ndjson jsonl", "application/x-ndjson", TEXT, { words: ["jsonl", "json lines"] }),

  format("image", "png", "PNG", "png", "image/png", "image/png"),
  format("image", "jpg", "JPG", "jpg jpeg jfif", "image/jpeg", "image/jpeg", { words: ["jpeg", "photo"] }),
  format("image", "webp", "WebP", "webp", "image/webp", "image/webp"),
  format("image", "avif", "AVIF", "avif", "image/avif", "image/avif", { write: false }),
  format("image", "gif", "GIF", "gif", "image/gif", "image/gif"),
  format("image", "bmp", "BMP", "bmp", "image/bmp", "image/bmp", { words: ["bitmap"] }),
  format("image", "heic", "HEIC", "heic heif", "image/heic", "image/heic", { words: ["heif", "iphone photo"], write: false }),
  format("image", "tiff", "TIFF", "tiff tif", "image/tiff", "image/tiff", { words: ["tif"], read: false }),
  // DjVu is scanned pages. They are drawn by the decoder in core/djvu.ts, so the format only has to be known here.
  format("image", "djvu", "DjVu", "djvu djv", "image/vnd.djvu", "application/octet-stream", { words: ["scanned book", "ebook", "scan"], write: false }),
  format("image", "ico", "ICO", "ico", "image/x-icon", "application/octet-stream", { words: ["icon", "favicon"] }),

  format("cues", "srt", "SRT", "srt", "application/x-subrip", TEXT, { words: ["subtitles", "subrip"] }),
  format("cues", "vtt", "VTT", "vtt", "text/vtt", TEXT, { words: ["webvtt", "subtitles"] }),
  format("cues", "ass", "ASS", "ass ssa", "text/x-ssa", TEXT, { words: ["ssa", "subtitles"] }),
  format("cues", "sbv", "SBV", "sbv", TEXT, TEXT, { words: ["youtube subtitles"] }),
  format("cues", "lrc", "LRC", "lrc", TEXT, TEXT, { words: ["lyrics"] }),

  format("geo", "geojson", "GeoJSON", "geojson", "application/geo+json", TEXT, { words: ["map data"] }),
  format("geo", "kml", "KML", "kml", "application/vnd.google-earth.kml+xml", TEXT, { words: ["google earth"] }),
  format("geo", "gpx", "GPX", "gpx", "application/gpx+xml", TEXT, { words: ["gps track"] }),

  format("archive", "zip", "ZIP", "zip", ZIP, ZIP),
  format("archive", "tar", "TAR", "tar", "application/x-tar", "application/octet-stream"),
  format("archive", "tgz", "TAR.GZ", "tar.gz tgz", "application/gzip", "application/octet-stream", { words: ["tgz", "tarball"] }),
];

export const getFormat = (id: string) => FORMATS.find((one) => one.id === id);

/** The format a file's name says it is. */
export function formatOfName(name: string): Format | undefined {
  const lower = name.toLowerCase();
  const matches = FORMATS.flatMap((one) => one.extensions.filter((end) => lower.endsWith(`.${end}`)).map((end) => ({ one, end })));
  // The longest ending wins, so that "a.tar.gz" is not read as something ending in "gz".
  return matches.sort((a, b) => b.end.length - a.end.length)[0]?.one;
}
