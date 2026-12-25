/** Recognizes a file from its bytes. */
export interface Found {
  label: string;
  mime: string;
  /** Usual extensions, the most common first. */
  extensions: string[];
}
const found = (label: string, mime: string, ...extensions: string[]): Found => ({ label, mime, extensions });

const starts = (bytes: Uint8Array, text: string, at = 0) => [...text].every((c, i) => bytes[at + i] === c.charCodeAt(0));

const SIGNATURES: [magic: string, at: number, type: Found][] = [
  ["\x89PNG\r\n\x1a\n", 0, found("PNG image", "image/png", "png")],
  ["\xff\xd8\xff", 0, found("JPEG image", "image/jpeg", "jpg", "jpeg", "jfif")],
  ["GIF87a", 0, found("GIF image", "image/gif", "gif")],
  ["GIF89a", 0, found("GIF image", "image/gif", "gif")],
  ["II*\0", 0, found("TIFF image", "image/tiff", "tif", "tiff", "dng", "nef", "cr2", "arw")],
  ["MM\0*", 0, found("TIFF image", "image/tiff", "tif", "tiff", "nef")],
  ["\0\0\x01\0", 0, found("Windows icon", "image/x-icon", "ico")],
  ["8BPS", 0, found("Photoshop document", "image/vnd.adobe.photoshop", "psd")],
  ["%PDF-", 0, found("PDF document", "application/pdf", "pdf", "ai")],
  ["%!PS", 0, found("PostScript", "application/postscript", "ps", "eps")],
  ["{\\rtf", 0, found("Rich Text document", "application/rtf", "rtf")],
  ["\x1f\x8b", 0, found("Gzip compressed data", "application/gzip", "gz", "tgz", "svgz")],
  ["BZh", 0, found("Bzip2 compressed data", "application/x-bzip2", "bz2", "tbz2")],
  ["\xfd7zXZ\0", 0, found("XZ compressed data", "application/x-xz", "xz", "txz")],
  ["(\xb5/\xfd", 0, found("Zstandard compressed data", "application/zstd", "zst")],
  ["7z\xbc\xaf'\x1c", 0, found("7-Zip archive", "application/x-7z-compressed", "7z")],
  ["Rar!\x1a\x07", 0, found("RAR archive", "application/vnd.rar", "rar")],
  ["ustar", 257, found("TAR archive", "application/x-tar", "tar")],
  ["\0asm", 0, found("WebAssembly module", "application/wasm", "wasm")],
  ["\x7fELF", 0, found("Linux program (ELF)", "application/x-elf", "", "so", "o", "bin")],
  ["MZ", 0, found("Windows program", "application/vnd.microsoft.portable-executable", "exe", "dll", "sys")],
  ["\xcf\xfa\xed\xfe", 0, found("macOS program (Mach-O)", "application/x-mach-binary", "", "dylib", "o")],
  ["\xce\xfa\xed\xfe", 0, found("macOS program (Mach-O)", "application/x-mach-binary", "", "dylib", "o")],
  ["SQLite format 3\0", 0, found("SQLite database", "application/vnd.sqlite3", "sqlite", "db", "sqlite3")],
  ["\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1", 0, found("Old Microsoft Office file", "application/x-ole-storage", "doc", "xls", "ppt", "msg", "msi")],
  ["ID3", 0, found("MP3 audio", "audio/mpeg", "mp3")],
  ["OggS", 0, found("Ogg audio or video", "application/ogg", "ogg", "oga", "ogv", "opus")],
  ["fLaC", 0, found("FLAC audio", "audio/flac", "flac")],
  ["MThd", 0, found("MIDI music", "audio/midi", "mid", "midi")],
  ["wOFF", 0, found("WOFF font", "font/woff", "woff")],
  ["wOF2", 0, found("WOFF2 font", "font/woff2", "woff2")],
  ["OTTO", 0, found("OpenType font", "font/otf", "otf")],
  ["\0\x01\0\0\0", 0, found("TrueType font", "font/ttf", "ttf")],
  ["-----BEGIN ", 0, found("PEM block (certificate or key)", "application/x-pem-file", "pem", "crt", "cer", "key", "csr", "pub")],
];

/** Office documents and others are ZIP files with telling names inside. */
function zipKind(bytes: Uint8Array): Found {
  // Names are stored unpacked, both before each file and in the list at the end.
  const sample = [bytes.subarray(0, 65536), bytes.subarray(Math.max(65536, bytes.length - 65536))].map((part) =>
    new TextDecoder("windows-1252").decode(part),
  );
  const has = (name: string) => sample.some((text) => text.includes(name));
  if (has("word/document.xml"))
    return found("Word document", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "docx", "docm", "dotx");
  if (has("xl/workbook.xml")) return found("Excel workbook", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "xlsx", "xlsm");
  if (has("ppt/presentation.xml"))
    return found("PowerPoint slides", "application/vnd.openxmlformats-officedocument.presentationml.presentation", "pptx", "pptm");
  if (has("mimetypeapplication/epub+zip")) return found("EPUB book", "application/epub+zip", "epub");
  if (has("mimetypeapplication/vnd.oasis.opendocument.text")) return found("OpenDocument text", "application/vnd.oasis.opendocument.text", "odt");
  if (has("mimetypeapplication/vnd.oasis.opendocument.spreadsheet"))
    return found("OpenDocument sheet", "application/vnd.oasis.opendocument.spreadsheet", "ods");
  if (has("AndroidManifest.xml")) return found("Android app", "application/vnd.android.package-archive", "apk");
  if (has("META-INF/MANIFEST.MF")) return found("Java archive", "application/java-archive", "jar", "war");
  return found("ZIP archive", "application/zip", "zip");
}

function textKind(bytes: Uint8Array): Found | null {
  const bom16 = (bytes[0] === 0xff && bytes[1] === 0xfe) || (bytes[0] === 0xfe && bytes[1] === 0xff);
  if (bom16) return found("Text (UTF-16)", "text/plain", "txt", "csv", "reg");
  const head = bytes.subarray(0, 65536);
  if (head.some((b) => b < 9 || (b > 13 && b < 32 && b !== 27))) return null;
  let text: string;
  let encoding = "UTF-8";
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(head, { stream: true });
  } catch {
    text = new TextDecoder("windows-1252").decode(head);
    encoding = "a legacy encoding";
  }
  const start = text.trimStart();
  if (/^(<\?xml[\s\S]*?)?(<!--[\s\S]*?-->\s*)*(<!DOCTYPE svg[^>]*>\s*)?<svg[\s>]/i.test(start)) return found("SVG image", "image/svg+xml", "svg");
  if (/^<(!doctype html|html)[\s>]/i.test(start)) return found("HTML page", "text/html", "html", "htm");
  if (start.startsWith("<?xml")) return found("XML document", "application/xml", "xml", "plist", "xsd", "rss");
  if (start.startsWith("#!")) return found("Script", "text/x-shellscript", "sh", "", "py", "js", "rb", "pl");
  if (/^[[{]/.test(start) && bytes.length <= head.length) {
    try {
      JSON.parse(text);
      return found("JSON data", "application/json", "json", "map", "webmanifest", "geojson");
    } catch {}
  }
  return found(
    `Plain text (${encoding})`,
    "text/plain",
    "txt",
    "md",
    "csv",
    "tsv",
    "log",
    "json",
    "yaml",
    "yml",
    "toml",
    "ini",
    "env",
    "js",
    "ts",
    "tsx",
    "jsx",
    "css",
    "py",
    "rs",
    "go",
    "java",
    "c",
    "h",
    "cpp",
    "sql",
    "srt",
    "vtt",
    "conf",
    "gitignore",
    "",
  );
}

export function identifyBytes(bytes: Uint8Array): Found {
  if (starts(bytes, "PK\x03\x04") || starts(bytes, "PK\x05\x06")) return zipKind(bytes);
  if (starts(bytes, "RIFF")) {
    if (starts(bytes, "WEBP", 8)) return found("WebP image", "image/webp", "webp");
    if (starts(bytes, "WAVE", 8)) return found("WAV audio", "audio/wav", "wav");
    if (starts(bytes, "AVI ", 8)) return found("AVI video", "video/x-msvideo", "avi");
  }
  if (starts(bytes, "ftyp", 4)) {
    const brand = String.fromCharCode(...bytes.subarray(8, 12));
    if (/^avi[fs]/.test(brand)) return found("AVIF image", "image/avif", "avif");
    if (/^(hei[cxms]|hev[cx]|mif1|msf1)/.test(brand)) return found("HEIC image", "image/heic", "heic", "heif");
    if (brand === "M4A ") return found("MPEG-4 audio", "audio/mp4", "m4a", "m4b");
    if (brand === "qt  ") return found("QuickTime video", "video/quicktime", "mov");
    return found("MPEG-4 video", "video/mp4", "mp4", "m4v", "3gp");
  }
  if (starts(bytes, "\x1a\x45\xdf\xa3")) {
    const webm = new TextDecoder("windows-1252").decode(bytes.subarray(0, 64)).includes("webm");
    return webm ? found("WebM video", "video/webm", "webm") : found("Matroska video", "video/x-matroska", "mkv", "mka");
  }
  // Java classes and macOS universal programs share these four bytes. A class has a version of 45 or more here.
  if (starts(bytes, "\xca\xfe\xba\xbe"))
    return bytes[7] >= 45
      ? found("Java class", "application/java-vm", "class")
      : found("macOS universal program", "application/x-mach-binary", "", "dylib");
  // "BM" alone is common in text, so the reserved bytes of a bitmap are checked too.
  if (starts(bytes, "BM") && bytes[6] === 0 && bytes[7] === 0 && bytes[8] === 0 && bytes[9] === 0) return found("Bitmap image", "image/bmp", "bmp");
  for (const [magic, at, type] of SIGNATURES) if (starts(bytes, magic, at)) return type;
  if (bytes[0] === 0xff && (bytes[1] & 0xe6) === 0xe2) return found("MP3 audio", "audio/mpeg", "mp3");
  return textKind(bytes) ?? found("Unknown binary data", "application/octet-stream");
}
