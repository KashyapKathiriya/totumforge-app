import { ToolError } from "../../core/contract";

/**
 * TinyASR (Telegram, Apache-2.0): speech recognition in WebAssembly.
 * This wraps its C interface (tinyasr.h). It works in a browser worker and in Node, and knows nothing of the page.
 */
export interface Word {
  text: string;
  start: number;
  end: number;
  /** Written without a space before it. */
  join?: boolean;
}

interface Exports {
  memory: WebAssembly.Memory;
  tinyasr_alloc(n: number): number;
  tinyasr_dealloc(p: number, n: number): void;
  tinyasr_load(asr: number, asrLen: number, vad: number, vadLen: number, err: number, errLen: number): number;
  tinyasr_set_para(models: number, para: number, paraLen: number, err: number, errLen: number): number;
  tinyasr_free(models: number): void;
  tinyasr_lang_count(models: number): number;
  tinyasr_lang(models: number, i: number): number;
  tinyasr_file_new(models: number, lang: number, beam: number, err: number, errLen: number): number;
  tinyasr_file_push(file: number, pcm: number, n: number): void;
  tinyasr_file_finish(file: number): void;
  tinyasr_file_next(file: number): number;
  tinyasr_file_position(file: number): number;
  tinyasr_file_free(file: number): void;
}

const ERROR = 512;
/** Seconds of sound handed over at once: five seconds at 16 kHz. */
const CHUNK = 80_000;
/** Greedy decoding. The default beam of 4 is about a fifth slower for little gain. */
const BEAM = 1;

export interface Listening {
  signal?: AbortSignal;
  /** How much of the recording is done, from 0 to 1. */
  progress?: (done: number) => void;
}

/** One language model, loaded. */
export class Model {
  constructor(
    private readonly x: Exports,
    private readonly pointer: number,
  ) {}

  private text(p: number) {
    if (!p) return "";
    const bytes = new Uint8Array(this.x.memory.buffer);
    let end = p;
    while (bytes[end]) end++;
    return new TextDecoder().decode(bytes.slice(p, end));
  }

  /** The names this model gives its languages. */
  languages(): string[] {
    return Array.from({ length: this.x.tinyasr_lang_count(this.pointer) }, (_, i) => this.text(this.x.tinyasr_lang(this.pointer, i)));
  }

  /** Words and their times, in order. `pcm`: mono, 16 kHz, between -1 and 1. */
  transcribe(pcm: Float32Array, language: string, { signal, progress }: Listening = {}): Word[] {
    const x = this.x;
    const name = new TextEncoder().encode(`${language}\0`);
    const namePointer = x.tinyasr_alloc(name.length);
    new Uint8Array(x.memory.buffer).set(name, namePointer);
    const error = x.tinyasr_alloc(ERROR);
    new Uint8Array(x.memory.buffer)[error] = 0;
    const file = x.tinyasr_file_new(this.pointer, namePointer, BEAM, error, ERROR);
    const reason = this.text(error);
    x.tinyasr_dealloc(namePointer, name.length);
    x.tinyasr_dealloc(error, ERROR);
    if (!file) throw new ToolError("internal", "The model could not start listening.", { details: reason });
    const words: Word[] = [];
    const total = pcm.length / 16000;
    const drain = () => {
      for (let piece = x.tinyasr_file_next(file); piece; piece = x.tinyasr_file_next(file)) {
        words.push(...(JSON.parse(this.text(piece)) as Word[]));
        progress?.(total > 0 ? Math.min(1, x.tinyasr_file_position(file) / total) : 1);
      }
    };
    try {
      for (let at = 0; at < pcm.length; at += CHUNK) {
        signal?.throwIfAborted();
        const part = pcm.subarray(at, Math.min(at + CHUNK, pcm.length));
        const p = x.tinyasr_alloc(part.length * 4);
        new Float32Array(x.memory.buffer, p, part.length).set(part);
        x.tinyasr_file_push(file, p, part.length);
        x.tinyasr_dealloc(p, part.length * 4);
        drain();
      }
      x.tinyasr_file_finish(file);
      drain();
    } finally {
      x.tinyasr_file_free(file);
    }
    return words;
  }

  close() {
    this.x.tinyasr_free(this.pointer);
  }
}

/** The WebAssembly module, with the voice detector and the paragraph model that every language model uses. */
export class Runtime {
  private readonly x: Exports;
  private readonly vad: Uint8Array;
  private readonly paragraphs: Uint8Array | null;

  constructor(wasm: BufferSource, vad: Uint8Array, paragraphs: Uint8Array | null) {
    const now = () => performance.now() / 1000;
    this.x = new WebAssembly.Instance(new WebAssembly.Module(wasm), { env: { now } }).exports as unknown as Exports;
    this.vad = vad;
    this.paragraphs = paragraphs;
  }

  private put(bytes: Uint8Array): [number, number] {
    const p = this.x.tinyasr_alloc(bytes.length);
    new Uint8Array(this.x.memory.buffer).set(bytes, p);
    return [p, bytes.length];
  }

  /** `pack`: the uncompressed `.tzf` file. */
  load(pack: Uint8Array): Model {
    const x = this.x;
    const [a, aLength] = this.put(pack);
    const [v, vLength] = this.put(this.vad);
    const error = x.tinyasr_alloc(ERROR);
    new Uint8Array(x.memory.buffer)[error] = 0;
    const pointer = x.tinyasr_load(a, aLength, v, vLength, error, ERROR);
    const bytes = new Uint8Array(x.memory.buffer);
    let end = error;
    while (bytes[end]) end++;
    const reason = new TextDecoder().decode(bytes.slice(error, end));
    x.tinyasr_dealloc(a, aLength);
    x.tinyasr_dealloc(v, vLength);
    x.tinyasr_dealloc(error, ERROR);
    if (!pointer) throw new ToolError("internal", "The speech model could not be read.", { fix: "Try again; if it keeps failing, clear the downloaded models in Settings.", details: reason });
    if (this.paragraphs) {
      const [p, pLength] = this.put(this.paragraphs);
      const e = x.tinyasr_alloc(ERROR);
      x.tinyasr_set_para(pointer, p, pLength, e, ERROR);
      x.tinyasr_dealloc(p, pLength);
      x.tinyasr_dealloc(e, ERROR);
    }
    return new Model(x, pointer);
  }
}

/** The text of the words: a space before each, unless it is joined to the one before. A line break word ends a paragraph. */
export function wordsToText(words: Word[], solid = false): string {
  let out = "";
  for (const { text, join } of words) {
    const breaks = text.startsWith("\n");
    out += out && !breaks && !join && !solid && !out.endsWith("\n") ? ` ${text}` : text;
  }
  return out.replace(/[ \t]+\n/g, "\n").trim();
}

/** Lines of subtitles: a line ends at a full stop, after enough words, or at a pause. */
export function wordsToParts(words: Word[], solid = false): { timestamp: [number, number | null]; text: string }[] {
  const parts: { timestamp: [number, number | null]; text: string }[] = [];
  let line: Word[] = [];
  const flush = () => {
    const text = wordsToText(line, solid).replace(/\s*\n+\s*/g, " ");
    if (text) parts.push({ timestamp: [line[0].start, line[line.length - 1].end], text });
    line = [];
  };
  for (const word of words) {
    if (/^\n/.test(word.text)) {
      flush();
      continue;
    }
    const last = line[line.length - 1];
    if (last && word.start - last.end > 1.2) flush();
    line.push(word);
    const long = word.end - line[0].start > 6 || wordsToText(line, solid).length > 70;
    if (long || /[.!?。！？…]$/.test(word.text)) flush();
  }
  flush();
  return parts;
}
