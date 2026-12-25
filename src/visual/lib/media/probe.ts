/** Reads what a video or sound file holds from its headers, without decoding it. */
export interface Track {
  kind: "video" | "audio" | "text" | "other";
  codec: string;
  width?: number;
  height?: number;
  fps?: number;
  rate?: number;
  channels?: number;
  bits?: number;
  language?: string;
}
export interface MediaFacts {
  container: string;
  /** Seconds, when the headers say. */
  duration?: number;
  tracks: Track[];
}

const text = (b: Uint8Array, at: number, length: number) => String.fromCharCode(...b.subarray(at, at + length));
const view = (b: Uint8Array) => new DataView(b.buffer, b.byteOffset, b.byteLength);
const read = async (blob: Blob, from: number, length: number) => new Uint8Array(await blob.slice(from, from + length).arrayBuffer());

const CODECS: Record<string, string> = {
  avc1: "H.264 (AVC)",
  avc3: "H.264 (AVC)",
  hvc1: "H.265 (HEVC)",
  hev1: "H.265 (HEVC)",
  vp08: "VP8",
  vp09: "VP9",
  av01: "AV1",
  mp4v: "MPEG-4 Visual",
  mp4a: "AAC (MPEG-4 audio)",
  "ac-3": "Dolby Digital (AC-3)",
  "ec-3": "Dolby Digital Plus",
  Opus: "Opus",
  fLaC: "FLAC",
  alac: "Apple Lossless",
  ".mp3": "MP3",
  apch: "ProRes 422 HQ",
  apcn: "ProRes 422",
  sowt: "PCM",
  twos: "PCM",
  tx3g: "Timed text",
  V_VP8: "VP8",
  V_VP9: "VP9",
  V_AV1: "AV1",
  "V_MPEG4/ISO/AVC": "H.264 (AVC)",
  "V_MPEGH/ISO/HEVC": "H.265 (HEVC)",
  A_OPUS: "Opus",
  A_VORBIS: "Vorbis",
  A_AAC: "AAC",
  A_FLAC: "FLAC",
  "A_MPEG/L3": "MP3",
  A_AC3: "Dolby Digital (AC-3)",
  "A_PCM/INT/LIT": "PCM",
  "S_TEXT/UTF8": "SubRip text",
  "S_TEXT/WEBVTT": "WebVTT",
  "S_TEXT/ASS": "ASS",
};
const codecName = (id: string) => CODECS[id] ?? id.trim();

/* ---------- MP4 and MOV ---------- */

interface Box {
  type: string;
  body: Uint8Array;
}
function boxes(b: Uint8Array): Box[] {
  const found: Box[] = [];
  const v = view(b);
  for (let at = 0; at + 8 <= b.length;) {
    let size = v.getUint32(at);
    let header = 8;
    if (size === 1 && at + 16 <= b.length) {
      size = Number(v.getBigUint64(at + 8));
      header = 16;
    } else if (size === 0) size = b.length - at;
    if (size < header) break;
    found.push({ type: text(b, at + 4, 4), body: b.subarray(at + header, Math.min(b.length, at + size)) });
    at += size;
  }
  return found;
}
const child = (b: Uint8Array | undefined, type: string) => (b ? boxes(b).find((box) => box.type === type)?.body : undefined);

/** Duration and time scale from mvhd or mdhd, which share their first fields. */
function timing(b: Uint8Array) {
  const v = view(b);
  const long = b[0] === 1;
  const scale = v.getUint32(long ? 20 : 12);
  const units = long ? Number(v.getBigUint64(24)) : v.getUint32(16);
  return { scale, units, end: long ? 32 : 20 };
}

function mp4Track(trak: Uint8Array): Track {
  const mdia = child(trak, "mdia");
  const handler = child(mdia, "hdlr");
  const type = handler ? text(handler, 8, 4) : "";
  const kind = type === "vide" ? "video" : type === "soun" ? "audio" : ["text", "sbtl", "subt"].includes(type) ? "text" : "other";
  const stbl = child(child(mdia, "minf"), "stbl");
  const stsd = child(stbl, "stsd");
  const entry = stsd ? boxes(stsd.subarray(8))[0] : undefined;
  const track: Track = { kind, codec: entry ? codecName(entry.type) : "Unknown" };
  const mdhd = child(mdia, "mdhd");
  const time = mdhd ? timing(mdhd) : undefined;
  if (mdhd && time) {
    const packed = view(mdhd).getUint16(time.end);
    const code = String.fromCharCode(96 + ((packed >> 10) & 31), 96 + ((packed >> 5) & 31), 96 + (packed & 31));
    if (/^[a-z]{3}$/.test(code) && code !== "und") track.language = code;
  }
  if (entry && kind === "video" && entry.body.length >= 28) {
    const v = view(entry.body);
    track.width = v.getUint16(24);
    track.height = v.getUint16(26);
    const stts = child(stbl, "stts");
    if (stts && time?.units && time.scale) {
      const s = view(stts);
      let frames = 0;
      for (let i = 0; i < s.getUint32(4) && 16 + i * 8 <= stts.length; i++) frames += s.getUint32(8 + i * 8);
      if (frames > 1) track.fps = Math.round((frames / (time.units / time.scale)) * 1000) / 1000;
    }
  }
  if (entry && kind === "audio" && entry.body.length >= 28) {
    const v = view(entry.body);
    track.channels = v.getUint16(16);
    track.rate = v.getUint32(24) >>> 16;
  }
  return track;
}

async function mp4(blob: Blob): Promise<MediaFacts | null> {
  let brand = "";
  let moov: Uint8Array | undefined;
  // Only the top-level headers are read on the way to "moov", which is often at the end of the file.
  for (let at = 0, n = 0; at + 8 <= blob.size && n < 1000; n++) {
    const head = await read(blob, at, 16);
    let size = view(head).getUint32(0);
    let header = 8;
    if (size === 1 && head.length === 16) {
      size = Number(view(head).getBigUint64(8));
      header = 16;
    } else if (size === 0) size = blob.size - at;
    if (size < header) break;
    const type = text(head, 4, 4);
    if (type === "ftyp") brand = text(await read(blob, at + 8, 4), 0, 4);
    if (type === "moov") {
      if (size > 64 * 1024 * 1024) return null;
      moov = await read(blob, at + header, size - header);
      break;
    }
    at += size;
  }
  if (!moov) return null;
  const mvhd = child(moov, "mvhd");
  const time = mvhd ? timing(mvhd) : undefined;
  return {
    container: brand === "qt  " ? "QuickTime (MOV)" : brand.startsWith("M4A") ? "MPEG-4 audio (M4A)" : "MPEG-4 (MP4)",
    duration: time?.scale && time.units ? time.units / time.scale : undefined,
    tracks: boxes(moov)
      .filter((box) => box.type === "trak")
      .map((box) => mp4Track(box.body)),
  };
}

/* ---------- WebM and Matroska ---------- */

/** A variable-length EBML number. `keep` leaves the marker bit, as element IDs do. */
export function vint(b: Uint8Array, at: number, keep = false) {
  let length = 1;
  for (let mask = 0x80; length <= 8 && !(b[at] & mask); mask >>= 1) length++;
  if (length > 8 || at + length > b.length) return null;
  let value = keep ? b[at] : b[at] & (0xff >> length);
  let ones = !keep && value === 0xff >> length;
  for (let i = 1; i < length; i++) {
    value = value * 256 + b[at + i];
    ones = ones && b[at + i] === 0xff;
  }
  return { value, length, unknown: ones };
}
export function elements(b: Uint8Array, from = 0, to = b.length) {
  const found: { id: number; start: number; data: number; end: number; unknown: boolean }[] = [];
  for (let at = from; at < to;) {
    const id = vint(b, at, true);
    const size = id && vint(b, at + id.length);
    if (!id || !size) break;
    const data = at + id.length + size.length;
    const end = size.unknown ? to : Math.min(to, data + size.value);
    found.push({ id: id.value, start: at, data, end, unknown: size.unknown });
    at = end;
  }
  return found;
}
const uint = (b: Uint8Array) => b.reduce((n, x) => n * 256 + x, 0);
const float = (b: Uint8Array) => (b.length === 4 ? view(b).getFloat32(0) : b.length === 8 ? view(b).getFloat64(0) : 0);

async function matroska(blob: Blob): Promise<MediaFacts | null> {
  const b = await read(blob, 0, 4 * 1024 * 1024);
  const top = elements(b);
  const head = top.find((e) => e.id === 0x1a45dfa3);
  const segment = top.find((e) => e.id === 0x18538067);
  if (!head || !segment) return null;
  const inside = (e: { data: number; end: number }) => elements(b, e.data, e.end);
  const body = (e: { data: number; end: number }) => b.subarray(e.data, e.end);
  const docType = inside(head).find((e) => e.id === 0x4282);
  const facts: MediaFacts = { container: docType && text(b, docType.data, 4) === "webm" ? "WebM" : "Matroska (MKV)", tracks: [] };
  for (const part of inside(segment)) {
    if (part.id === 0x1549a966) {
      const info = inside(part);
      const scale = info.find((e) => e.id === 0x2ad7b1);
      const duration = info.find((e) => e.id === 0x4489);
      if (duration) facts.duration = (float(body(duration)) * (scale ? uint(body(scale)) : 1_000_000)) / 1e9;
    }
    if (part.id !== 0x1654ae6b) continue;
    for (const entry of inside(part).filter((e) => e.id === 0xae)) {
      const fields = inside(entry);
      const get = (id: number) => fields.find((e) => e.id === id);
      const type = uint(body(get(0x83) ?? { data: 0, end: 0 }));
      const codec = get(0x86);
      const track: Track = {
        kind: type === 1 ? "video" : type === 2 ? "audio" : type === 17 ? "text" : "other",
        codec: codec ? codecName(new TextDecoder().decode(body(codec)).replace(/\0+$/, "")) : "Unknown",
      };
      const language = get(0x22b59c);
      if (language) track.language = text(b, language.data, language.end - language.data);
      const frame = get(0x23e383);
      if (frame && type === 1) track.fps = Math.round((1e9 / uint(body(frame))) * 1000) / 1000;
      for (const e of [get(0xe0), get(0xe1)].flatMap((group) => (group ? inside(group) : []))) {
        if (e.id === 0xb0) track.width = uint(body(e));
        if (e.id === 0xba) track.height = uint(body(e));
        if (e.id === 0xb5) track.rate = Math.round(float(body(e)));
        if (e.id === 0x9f) track.channels = uint(body(e));
        if (e.id === 0x6264) track.bits = uint(body(e));
      }
      facts.tracks.push(track);
    }
  }
  return facts;
}

/**
 * Browsers leave the length out of the WebM files they record, so players cannot seek or show it.
 * This writes it into the header. The bytes come back unchanged when the layout is not the expected one.
 */
export function setWebmDuration(b: Uint8Array<ArrayBuffer>, milliseconds: number): BlobPart[] {
  const segment = elements(b, 0, Math.min(b.length, 1 << 20)).find((e) => e.id === 0x18538067);
  if (!segment || !segment.unknown) return [b];
  const info = elements(b, segment.data, Math.min(b.length, 1 << 20)).find((e) => e.id === 0x1549a966);
  if (!info || info.unknown) return [b];
  const fields = elements(b, info.data, info.end);
  if (fields.some((e) => e.id === 0x4489)) return [b];
  const scale = fields.find((e) => e.id === 0x2ad7b1);
  const unit = scale ? uint(b.subarray(scale.data, scale.end)) : 1_000_000;
  const duration = new Uint8Array(11);
  duration.set([0x44, 0x89, 0x88]);
  view(duration).setFloat64(3, (milliseconds * 1e6) / unit);
  const size = info.end - info.data + duration.length;
  const header = new Uint8Array([0x15, 0x49, 0xa9, 0x66, 0x01, 0, 0, 0, 0, 0, 0, 0]);
  view(header).setUint32(8, size);
  return [b.subarray(0, info.start), header, b.subarray(info.data, info.end), duration, b.subarray(info.end)];
}

/* ---------- Sound files ---------- */

async function wave(blob: Blob): Promise<MediaFacts | null> {
  const track: Track = { kind: "audio", codec: "PCM" };
  let byteRate = 0;
  let dataSize = 0;
  for (let at = 12, n = 0; at + 8 <= blob.size && n < 200; n++) {
    const head = await read(blob, at, 8);
    const id = text(head, 0, 4);
    const size = view(head).getUint32(4, true);
    if (id === "fmt ") {
      const f = view(await read(blob, at + 8, 16));
      const format = f.getUint16(0, true);
      track.codec =
        ({ 1: "PCM", 3: "PCM floating point", 6: "A-law", 7: "µ-law", 85: "MP3", 65534: "PCM" } as Record<number, string>)[format] ??
        `Format ${format}`;
      track.channels = f.getUint16(2, true);
      track.rate = f.getUint32(4, true);
      byteRate = f.getUint32(8, true);
      track.bits = f.getUint16(14, true);
    }
    if (id === "data") dataSize = Math.min(size, blob.size - at - 8);
    at += 8 + size + (size % 2);
  }
  return byteRate ? { container: "WAV", duration: dataSize / byteRate, tracks: [track] } : null;
}

async function flac(blob: Blob): Promise<MediaFacts | null> {
  const b = await read(blob, 0, 42);
  if (b.length < 42 || (b[4] & 127) !== 0) return null;
  const rate = (b[18] << 12) | (b[19] << 4) | (b[20] >> 4);
  const channels = ((b[20] >> 1) & 7) + 1;
  const bits = (((b[20] & 1) << 4) | (b[21] >> 4)) + 1;
  const samples = (b[21] & 15) * 2 ** 32 + view(b).getUint32(22);
  return {
    container: "FLAC",
    duration: rate && samples ? samples / rate : undefined,
    tracks: [{ kind: "audio", codec: "FLAC", rate, channels, bits }],
  };
}

async function ogg(blob: Blob): Promise<MediaFacts | null> {
  const head = await read(blob, 0, 4096);
  const start = 27 + head[26];
  const v = view(head);
  let track: Track;
  if (text(head, start, 8) === "OpusHead") track = { kind: "audio", codec: "Opus", channels: head[start + 9], rate: 48000 };
  else if (text(head, start + 1, 6) === "vorbis")
    track = { kind: "audio", codec: "Vorbis", channels: head[start + 11], rate: v.getUint32(start + 12, true) };
  else return { container: "Ogg", tracks: [] };
  const skip = track.codec === "Opus" ? v.getUint16(start + 10, true) : 0;
  const tail = await read(blob, Math.max(0, blob.size - 65536), 65536);
  let granule = 0;
  // The last page counts all the samples before its end.
  for (let at = tail.length - 14; at >= 0; at--)
    if (text(tail, at, 4) === "OggS") {
      granule = Number(view(tail).getBigUint64(at + 6, true));
      break;
    }
  return { container: "Ogg", duration: granule > skip ? (granule - skip) / track.rate! : undefined, tracks: [track] };
}

const MP3_RATES = [44100, 48000, 32000];
async function mp3(blob: Blob): Promise<MediaFacts | null> {
  const id3 = await read(blob, 0, 10);
  const skip = text(id3, 0, 3) === "ID3" ? 10 + ((id3[6] << 21) | (id3[7] << 14) | (id3[8] << 7) | id3[9]) : 0;
  const b = await read(blob, skip, 65536);
  for (let at = 0; at + 200 < b.length || (at + 4 <= b.length && at < 4); at++) {
    if (b[at] !== 0xff || (b[at + 1] & 0xe0) !== 0xe0) continue;
    const version = (b[at + 1] >> 3) & 3;
    const layer = (b[at + 1] >> 1) & 3;
    const bitrateIndex = b[at + 2] >> 4;
    const rateIndex = (b[at + 2] >> 2) & 3;
    if (version === 1 || layer !== 1 || bitrateIndex === 0 || bitrateIndex === 15 || rateIndex === 3) continue;
    const one = version === 3;
    const rate = MP3_RATES[rateIndex] / (one ? 1 : version === 2 ? 2 : 4);
    const kbps = (
      one ? [32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320] : [8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160]
    )[bitrateIndex - 1];
    const mono = b[at + 3] >> 6 === 3;
    const xing = at + 4 + (one ? (mono ? 17 : 32) : mono ? 9 : 17);
    let duration = ((blob.size - skip - at) * 8) / (kbps * 1000);
    if (["Xing", "Info"].includes(text(b, xing, 4)) && b[xing + 7] & 1) duration = (view(b).getUint32(xing + 8) * (one ? 1152 : 576)) / rate;
    return { container: "MP3", duration, tracks: [{ kind: "audio", codec: "MP3", rate, channels: mono ? 1 : 2 }] };
  }
  return null;
}

/** Null when the file is not one of the known kinds, or is too damaged to read. */
export async function probe(blob: Blob): Promise<MediaFacts | null> {
  const b = await read(blob, 0, 16);
  if (b.length < 4) return null;
  try {
    if (text(b, 4, 4) === "ftyp" || text(b, 4, 4) === "moov") return await mp4(blob);
    if (view(b).getUint32(0) === 0x1a45dfa3) return await matroska(blob);
    if (text(b, 0, 4) === "RIFF" && text(b, 8, 4) === "WAVE") return await wave(blob);
    if (text(b, 0, 4) === "fLaC") return await flac(blob);
    if (text(b, 0, 4) === "OggS") return await ogg(blob);
    if (text(b, 0, 3) === "ID3" || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0)) return await mp3(blob);
  } catch (error) {
    // Cut-off headers end up reading past the end.
    if (!(error instanceof RangeError)) throw error;
  }
  return null;
}
