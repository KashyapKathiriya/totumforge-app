import { lengthOf, type Sound } from "./dsp";

export type Depth = 16 | 24 | 32;

/** A WAV file. 16 and 24 bits are whole numbers, 32 bits is floating point. */
export function encodeWav(sound: Sound, depth: Depth = 16): Uint8Array<ArrayBuffer> {
  const channels = sound.channels.length;
  const samples = lengthOf(sound);
  const bytes = depth / 8;
  const size = samples * channels * bytes;
  const out = new Uint8Array(44 + size + (size % 2));
  const view = new DataView(out.buffer);
  const word = (at: number, text: string) => [...text].forEach((c, i) => (out[at + i] = c.charCodeAt(0)));
  word(0, "RIFF");
  view.setUint32(4, out.length - 8, true);
  word(8, "WAVE");
  word(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, depth === 32 ? 3 : 1, true);
  view.setUint16(22, channels, true);
  view.setUint32(24, sound.rate, true);
  view.setUint32(28, sound.rate * channels * bytes, true);
  view.setUint16(32, channels * bytes, true);
  view.setUint16(34, depth, true);
  word(36, "data");
  view.setUint32(40, size, true);
  let at = 44;
  const top = 2 ** (depth - 1);
  for (let i = 0; i < samples; i++)
    for (let c = 0; c < channels; c++) {
      const x = sound.channels[c][i];
      if (depth === 32) view.setFloat32(at, x, true);
      else {
        const value = Math.max(-top, Math.min(top - 1, Math.round(x * top)));
        if (depth === 16) view.setInt16(at, value, true);
        else {
          view.setUint16(at, value & 0xffff, true);
          view.setInt8(at + 2, value >> 16);
        }
      }
      at += bytes;
    }
  return out;
}

export const wavBlob = (sound: Sound, depth: Depth = 16) => new Blob([encodeWav(sound, depth)], { type: "audio/wav" });
