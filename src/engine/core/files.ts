import type { EngineFile } from "./contract";

const ascii = (bytes: Uint8Array, start: number, length: number) => String.fromCharCode(...bytes.subarray(start, start + length));

const startsWith = (bytes: Uint8Array, ...values: number[]) => values.every((value, i) => bytes[i] === value);

/** Detects a file type from its first bytes. Returns "" when the bytes match nothing known. */
export function sniffBytes(bytes: Uint8Array): string {
  if (startsWith(bytes, 0x89, 0x50, 0x4e, 0x47)) return "image/png";
  if (startsWith(bytes, 0xff, 0xd8, 0xff)) return "image/jpeg";
  if (ascii(bytes, 0, 4) === "GIF8") return "image/gif";
  if (ascii(bytes, 0, 4) === "RIFF" && ascii(bytes, 8, 4) === "WEBP") return "image/webp";
  if (ascii(bytes, 0, 2) === "BM") return "image/bmp";
  if (ascii(bytes, 4, 4) === "ftyp") {
    const brand = ascii(bytes, 8, 4);
    if (/^avi[fs]$/.test(brand)) return "image/avif";
    if (/^(hei[cxms]|hev[cx]|mif1|msf1)$/.test(brand)) return "image/heic";
    return "video/mp4";
  }
  if (ascii(bytes, 0, 4) === "RIFF" && ascii(bytes, 8, 4) === "WAVE") return "audio/wav";
  if (ascii(bytes, 0, 3) === "ID3" || (bytes[0] === 0xff && [0xfb, 0xf3, 0xf2].includes(bytes[1]))) return "audio/mpeg";
  if (ascii(bytes, 0, 4) === "OggS") return "audio/ogg";
  if (ascii(bytes, 0, 4) === "fLaC") return "audio/flac";
  if (startsWith(bytes, 0x1a, 0x45, 0xdf, 0xa3)) return "video/webm";
  // Some PDFs carry a few stray bytes before the header.
  if (ascii(bytes, 0, 1024).includes("%PDF-")) return "application/pdf";
  if (startsWith(bytes, 0x50, 0x4b, 0x03, 0x04)) return "application/zip";
  return "";
}

const isText = (bytes: Uint8Array) => {
  if (bytes.includes(0)) return false;
  try {
    // "stream" allows a character cut off at the end of the slice.
    new TextDecoder("utf-8", { fatal: true }).decode(bytes, { stream: true });
    return true;
  } catch {
    return false;
  }
};

export async function sniffFile(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.slice(0, 4096).arrayBuffer());
  const known = sniffBytes(bytes);
  if (known) return known;
  if (isText(bytes)) return /^\s*(<\?xml[\s\S]*)?<svg[\s>]/i.test(new TextDecoder().decode(bytes)) ? "image/svg+xml" : "text/plain";
  return "application/octet-stream";
}

const EXTENSIONS: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/gif": "gif",
  "image/webp": "webp",
  "image/avif": "avif",
  "image/heic": "heic",
  "image/bmp": "bmp",
  "image/svg+xml": "svg",
  "application/pdf": "pdf",
  "application/zip": "zip",
  "video/mp4": "mp4",
  "video/webm": "webm",
  "audio/wav": "wav",
  "audio/mpeg": "mp3",
  "audio/ogg": "ogg",
  "audio/flac": "flac",
  "text/plain": "txt",
};
export const extensionFor = (type: string) => EXTENSIONS[type] ?? "bin";

export const baseName = (name: string) => name.replace(/\.[^.]+$/, "") || name;

/** Removes characters that Windows, macOS or Linux do not allow in names. */
export const safeName = (name: string) => name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, "-").trim() || "file";

export const isEngineFile = (value: unknown): value is EngineFile =>
  typeof value === "object" && value !== null && "blob" in value && (value as EngineFile).blob instanceof Blob;

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 ** 2) return `${(bytes / 1024).toFixed(bytes < 10240 ? 1 : 0)} KB`;
  return `${(bytes / 1024 ** 2).toFixed(1)} MB`;
}
