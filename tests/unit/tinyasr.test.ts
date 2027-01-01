import { existsSync, readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { describe, expect, test } from "vitest";
import { SPOKEN } from "@/engine/tools/speech-to-text/languages";
import { toSrt } from "@/engine/tools/speech-to-text/srt";
import { Runtime, wordsToParts, wordsToText, type Word } from "@/engine/tools/speech-to-text/tinyasr";

const w = (text: string, start: number, end: number, join = false): Word => ({ text, start, end, join });

describe("TinyASR words", () => {
  test("a space before each word, none where the word is joined, and paragraphs kept", () => {
    const words = [w("Hello,", 0, 1), w("world.", 1, 2), w("\n\n", 2, 2.1, true), w("Next", 3, 4), w("line", 4, 5), w("ខ្មែរ", 5, 6, true)];
    expect(wordsToText(words)).toBe("Hello, world.\n\nNext lineខ្មែរ");
  });

  test("languages written without spaces are joined", () => {
    expect(wordsToText([w("你", 0, 1), w("好", 1, 2), w("。", 2, 3)], true)).toBe("你好。");
  });

  test("subtitles break at a full stop, a long pause and a long line", () => {
    const words = [w("One", 0, 1), w("two.", 1, 2), w("Three", 2.5, 3), w("four", 5, 6), w("five", 6, 7)];
    const parts = wordsToParts(words);
    expect(parts.map((part) => part.text)).toEqual(["One two.", "Three", "four five"]);
    expect(toSrt(parts, 7)).toContain("00:00:00,000 --> 00:00:02,000\nOne two.");
  });

  test("a paragraph break ends a subtitle line and is not part of its text", () => {
    const parts = wordsToParts([w("Go", 0, 1), w("\n\n", 1, 1, true), w("on", 1.2, 2)]);
    expect(parts.map((part) => part.text)).toEqual(["Go", "on"]);
  });
});

describe("TinyASR languages", () => {
  test("every language is offered once, with a model file name", () => {
    expect(new Set(SPOKEN.map((l) => l.value)).size).toBe(SPOKEN.length);
    for (const l of SPOKEN) expect(l.pack).toMatch(/^[a-z]+(-[a-z]+)*$/);
    expect(SPOKEN.length).toBeGreaterThan(70);
  });
});

// The real model is 33 MB, so this runs only where a copy was put: TINYASR_DIR holds tinyasr.wasm, en-ru-uk.tzf.gz,
// silero_vad.onnx.gz, tinypar.tpar.gz and s0.f32 (16 kHz mono floats saying "Mr. Quilter is the apostle of the middle classes").
const dir = process.env.TINYASR_DIR;
describe.skipIf(!dir || !existsSync(`${dir}/s0.f32`))("TinyASR with the real model", () => {
  test("listens to a recording and writes it with punctuation", () => {
    const read = (name: string) => readFileSync(`${dir}/${name}`);
    const runtime = new Runtime(read("tinyasr.wasm"), new Uint8Array(gunzipSync(read("silero_vad.onnx.gz"))), new Uint8Array(gunzipSync(read("tinypar.tpar.gz"))));
    const model = runtime.load(new Uint8Array(gunzipSync(read("en-ru-uk.tzf.gz"))));
    expect(model.languages()).toEqual(["en", "ru", "uk"]);
    const bytes = read("s0.f32");
    const sound = new Float32Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length));
    const words = model.transcribe(sound, "en");
    expect(wordsToText(words)).toBe("Mr. Quilter is the apostle of the middle classes, and we're glad to welcome his gospel.");
    model.close();
  });
});
