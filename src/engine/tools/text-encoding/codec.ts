import { ToolError } from "../../core/contract";

/** A guess from the bytes. UTF-8 and UTF-16 are reliable, older encodings are not. */
export function detect(bytes: Uint8Array): { encoding: string; sure: boolean } {
  if (bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) return { encoding: "utf-8", sure: true };
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return { encoding: "utf-16le", sure: true };
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return { encoding: "utf-16be", sure: true };
  // Without a mark, UTF-16 of mostly Latin text has a zero in every other place.
  const head = bytes.subarray(0, 4096);
  let even = 0;
  let odd = 0;
  head.forEach((b, i) => b === 0 && (i % 2 ? odd++ : even++));
  if (odd > head.length / 5 && even < odd / 10) return { encoding: "utf-16le", sure: false };
  if (even > head.length / 5 && odd < even / 10) return { encoding: "utf-16be", sure: false };
  try {
    new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    return { encoding: "utf-8", sure: true };
  } catch {}
  // Cyrillic and similar text has long runs of high bytes. Western text has single accented letters.
  let high = 0;
  let paired = 0;
  for (let i = 0; i < bytes.length; i++) {
    if (bytes[i] < 0xc0) continue;
    high++;
    if (bytes[i - 1] >= 0xc0) paired++;
  }
  return { encoding: high > 4 && paired / high > 0.6 ? "windows-1251" : "windows-1252", sure: false };
}

export function decode(bytes: Uint8Array, encoding: string): string {
  try {
    return new TextDecoder(encoding, { fatal: true }).decode(bytes);
  } catch (error) {
    if (error instanceof RangeError)
      throw new ToolError("browser_unsupported", `This browser cannot read ${encoding}.`, { fix: "Use a current browser." });
    throw new ToolError("invalid_input", `This is not valid ${encoding} text.`, { fix: "Choose another encoding under From." });
  }
}

/** Returns the bytes, and how many characters the encoding does not have. */
export function encode(text: string, encoding: string): { bytes: Uint8Array<ArrayBuffer>; lost: number } {
  if (encoding === "utf-8" || encoding === "utf-8-bom") {
    const bytes = new TextEncoder().encode((encoding === "utf-8-bom" ? "\ufeff" : "") + text);
    return { bytes, lost: 0 };
  }
  if (encoding.startsWith("utf-16")) {
    const bytes = new Uint8Array(text.length * 2 + 2);
    const view = new DataView(bytes.buffer);
    const little = encoding === "utf-16le";
    view.setUint16(0, 0xfeff, little);
    for (let i = 0; i < text.length; i++) view.setUint16(i * 2 + 2, text.charCodeAt(i), little);
    return { bytes, lost: 0 };
  }
  // A single-byte encoding is turned around: decode every high byte once to learn the table.
  const table = new Map<string, number>();
  if (encoding !== "ascii") {
    const decoder = new TextDecoder(encoding);
    for (let b = 128; b < 256; b++) {
      const char = decoder.decode(Uint8Array.of(b));
      if (char !== "\ufffd") table.set(char, b);
    }
  }
  let lost = 0;
  const bytes = Uint8Array.from([...text], (char) => {
    const code = char.codePointAt(0)!;
    if (code < 128) return code;
    const found = table.get(char);
    if (found !== undefined) return found;
    lost++;
    return 63;
  });
  return { bytes, lost };
}
