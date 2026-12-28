export interface Part {
  timestamp: [number, number | null];
  text: string;
}

function time(seconds: number) {
  const ms = Math.round(seconds * 1000);
  const two = (n: number) => String(n).padStart(2, "0");
  return `${two(Math.floor(ms / 3_600_000))}:${two(Math.floor(ms / 60_000) % 60)}:${two(Math.floor(ms / 1000) % 60)},${String(ms % 1000).padStart(3, "0")}`;
}

/** Numbered subtitles. A part with no end, the last one, ends with the sound. */
export const toSrt = (parts: Part[], length: number) =>
  parts
    .filter((part) => part.text.trim())
    .map(({ timestamp: [from, to], text }, i) => `${i + 1}\n${time(from)} --> ${time(to ?? length)}\n${text.trim()}\n`)
    .join("\n");

/** The samples of the 16-bit mono WAV that the app makes. */
export function readWav(bytes: ArrayBuffer): Float32Array {
  const samples = new Int16Array(bytes, 44, (bytes.byteLength - 44) >> 1);
  return Float32Array.from(samples, (s) => s / 32768);
}
