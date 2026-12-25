/** Reads and writes the tags of MP3 (ID3v2) and FLAC (Vorbis comments) files. The sound itself is never touched. */
export interface Cover {
  mime: string;
  data: Uint8Array<ArrayBuffer>;
}
export const FIELDS = ["title", "artist", "album", "albumArtist", "year", "track", "genre"] as const;
export type Field = (typeof FIELDS)[number];
export type Tags = Record<Field, string> & { cover?: Cover };
export const emptyTags = (): Tags => ({ title: "", artist: "", album: "", albumArtist: "", year: "", track: "", genre: "" });

const ID3: Record<Field, string> = { title: "TIT2", artist: "TPE1", album: "TALB", albumArtist: "TPE2", year: "TYER", track: "TRCK", genre: "TCON" };
const VORBIS: Record<Field, string> = {
  title: "TITLE",
  artist: "ARTIST",
  album: "ALBUM",
  albumArtist: "ALBUMARTIST",
  year: "DATE",
  track: "TRACKNUMBER",
  genre: "GENRE",
};

const ascii = (b: Uint8Array, at: number, n: number) => String.fromCharCode(...b.subarray(at, at + n));
const bytes = (s: string) => Uint8Array.from(s, (c) => c.charCodeAt(0));
const be = (n: number) => new Uint8Array([(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]);
const le = (n: number) => be(n).reverse();
const readBe = (b: Uint8Array, at: number, n = 4) => b.subarray(at, at + n).reduce((v, x) => v * 256 + x, 0);
const readLe = (b: Uint8Array, at: number) => readBe(b.slice(at, at + 4).reverse(), 0);
const syncsafe = (b: Uint8Array, at: number) => (b[at] << 21) | (b[at + 1] << 14) | (b[at + 2] << 7) | b[at + 3];
export function concat(parts: Uint8Array[]): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const part of parts) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}

export const tagKind = (b: Uint8Array): "mp3" | "flac" | null =>
  ascii(b, 0, 4) === "fLaC" ? "flac" : ascii(b, 0, 3) === "ID3" || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0) ? "mp3" : null;

/* ---------- ID3v2 ---------- */

const ENCODINGS = ["latin1", "utf-16", "utf-16be", "utf-8"];
function id3Text(b: Uint8Array): string {
  return new TextDecoder(ENCODINGS[b[0]] ?? "latin1").decode(b.subarray(1)).replace(/\0+$/, "").replace(/\0/g, "; ");
}
/** Frames of an existing tag as [id, body]. Version 2.2 and compressed or encrypted frames are left out. */
function id3Frames(b: Uint8Array): { version: number; end: number; frames: [string, Uint8Array][] } {
  if (ascii(b, 0, 3) !== "ID3" || b.length < 10) return { version: 3, end: 0, frames: [] };
  const version = b[3];
  const flags = b[5];
  let end = 10 + syncsafe(b, 6) + (flags & 16 ? 10 : 0);
  let body = b.subarray(10, 10 + syncsafe(b, 6));
  const unsync = (x: Uint8Array) => Uint8Array.from(x.filter((v, i) => !(v === 0 && x[i - 1] === 0xff)));
  if (flags & 128 && version < 4) body = unsync(body);
  end = Math.min(end, b.length);
  const frames: [string, Uint8Array][] = [];
  let at = flags & 64 ? (version === 4 ? syncsafe(body, 0) : readBe(body, 0) + 4) : 0;
  while (version >= 3 && at + 10 <= body.length && body[at]) {
    const id = ascii(body, at, 4);
    const size = version === 4 ? syncsafe(body, at + 4) : readBe(body, at + 4);
    const format = body[at + 9];
    let data = body.subarray(at + 10, at + 10 + size);
    at += 10 + size;
    if (version === 4) {
      if (format & 12) continue;
      if (format & 1) data = data.subarray(4);
      if (format & 2 || flags & 128) data = unsync(data);
    } else if (format & 192) continue;
    frames.push([id, data]);
  }
  return { version, end, frames };
}

export function readId3(b: Uint8Array): Tags {
  const tags = emptyTags();
  for (const [id, data] of id3Frames(b).frames) {
    const field = FIELDS.find((f) => ID3[f] === id || (f === "year" && id === "TDRC"));
    if (field) tags[field] = id3Text(data);
    if (id === "APIC") {
      let at = data.indexOf(0, 1);
      const mime = ascii(data, 1, at - 1);
      at += 2;
      // The description ends with one zero byte, or two for UTF-16.
      if (data[0] === 1 || data[0] === 2) {
        while (at + 1 < data.length && (data[at] || data[at + 1])) at += 2;
        at += 2;
      } else at = data.indexOf(0, at) + 1;
      tags.cover ??= { mime, data: data.slice(at) };
    }
  }
  return tags;
}

const textFrame = (value: string) => {
  if ([...value].every((c) => c.charCodeAt(0) < 128)) return concat([new Uint8Array([0]), bytes(value)]);
  // UTF-16 with a byte order mark, which version 2.3 readers understand.
  const out = new Uint8Array(3 + value.length * 2);
  out.set([1, 0xff, 0xfe]);
  for (let i = 0; i < value.length; i++) new DataView(out.buffer).setUint16(3 + i * 2, value.charCodeAt(i), true);
  return out;
};

/** The file with an ID3v2.3 tag in place of its old one. Frames this tool does not edit are kept. */
export function writeId3(file: Uint8Array, tags: Tags): Uint8Array<ArrayBuffer> {
  const old = id3Frames(file);
  const edited = new Set<string>([...Object.values(ID3), "TDRC", "APIC"]);
  // Version 2.4 has frames that 2.3 does not know. Only plain text and comments carry over safely.
  const kept = old.frames.filter(([id, data]) => !edited.has(id) && (old.version !== 4 || ((id.startsWith("T") || id === "COMM") && data[0] < 2)));
  const frames: [string, Uint8Array][] = [...FIELDS.filter((f) => tags[f]).map((f): [string, Uint8Array] => [ID3[f], textFrame(tags[f])]), ...kept];
  if (tags.cover) frames.push(["APIC", concat([new Uint8Array([0]), bytes(tags.cover.mime), new Uint8Array([0, 3, 0]), tags.cover.data])]);
  const body = concat(frames.flatMap(([id, data]) => [bytes(id), be(data.length), new Uint8Array(2), data]));
  const n = body.length;
  const header = concat([bytes("ID3"), new Uint8Array([3, 0, 0, (n >>> 21) & 127, (n >>> 14) & 127, (n >>> 7) & 127, n & 127])]);
  let audio = file.subarray(old.end);
  // An old ID3v1 tag at the end would disagree with the new one.
  if (audio.length >= 128 && ascii(audio, audio.length - 128, 3) === "TAG") audio = audio.subarray(0, audio.length - 128);
  return concat([...(frames.length ? [header, body] : []), audio]);
}

/* ---------- FLAC ---------- */

function flacBlocks(b: Uint8Array) {
  const blocks: { type: number; data: Uint8Array }[] = [];
  let at = 4;
  for (let last = false; !last && at + 4 <= b.length;) {
    last = (b[at] & 128) !== 0;
    const size = readBe(b, at + 1, 3);
    blocks.push({ type: b[at] & 127, data: b.subarray(at + 4, at + 4 + size) });
    at += 4 + size;
  }
  return { blocks, audio: b.subarray(at) };
}
function comments(data: Uint8Array) {
  const decode = new TextDecoder();
  let at = 4 + readLe(data, 0);
  const vendor = data.subarray(4, at);
  const count = readLe(data, at);
  at += 4;
  const list: string[] = [];
  for (let i = 0; i < count && at + 4 <= data.length; i++) {
    const size = readLe(data, at);
    list.push(decode.decode(data.subarray(at + 4, at + 4 + size)));
    at += 4 + size;
  }
  return { vendor, list };
}

export function readFlac(b: Uint8Array): Tags {
  const tags = emptyTags();
  for (const { type, data } of flacBlocks(b).blocks) {
    if (type === 4)
      for (const entry of comments(data).list) {
        const at = entry.indexOf("=");
        const field = FIELDS.find((f) => VORBIS[f] === entry.slice(0, at).toUpperCase());
        if (field) tags[field] = tags[field] ? `${tags[field]}; ${entry.slice(at + 1)}` : entry.slice(at + 1);
      }
    if (type === 6) {
      const mimeSize = readBe(data, 4);
      const descSize = readBe(data, 8 + mimeSize);
      const start = 8 + mimeSize + 4 + descSize + 16;
      tags.cover ??= { mime: ascii(data, 8, mimeSize), data: data.slice(start + 4, start + 4 + readBe(data, start)) };
    }
  }
  return tags;
}

export function writeFlac(file: Uint8Array, tags: Tags): Uint8Array<ArrayBuffer> {
  const { blocks, audio } = flacBlocks(file);
  const encode = new TextEncoder();
  const old = blocks.find((block) => block.type === 4);
  const { vendor, list } = old ? comments(old.data) : { vendor: encode.encode("TotumForge"), list: [] as string[] };
  const names = new Set<string>(Object.values(VORBIS));
  const all = [
    ...FIELDS.filter((f) => tags[f]).map((f) => `${VORBIS[f]}=${tags[f]}`),
    ...list.filter((e) => !names.has(e.split("=")[0].toUpperCase())),
  ];
  const comment = concat([
    le(vendor.length),
    vendor,
    le(all.length),
    ...all.flatMap((entry) => [le(encode.encode(entry).length), encode.encode(entry)]),
  ]);
  const next = blocks.filter((block) => block.type !== 4 && block.type !== 6 && block.type !== 1);
  next.push({ type: 4, data: comment });
  if (tags.cover) {
    const { mime, data } = tags.cover;
    // Picture type 3 is the front cover. Width, height, depth and color count may be zero.
    next.push({ type: 6, data: concat([be(3), be(mime.length), bytes(mime), be(0), new Uint8Array(16), be(data.length), data]) });
  }
  if (next.some((block) => block.data.length > 0xffffff)) throw new Error("The cover picture is too large for a FLAC file. Use one under 16 MB.");
  const head = next.flatMap((block, i) => [
    new Uint8Array([block.type | (i === next.length - 1 ? 128 : 0)]),
    be(block.data.length).subarray(1),
    block.data,
  ]);
  return concat([bytes("fLaC"), ...head, audio]);
}
