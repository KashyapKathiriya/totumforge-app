import { ToolError, type FileItem, type RunTool } from "../../core/contract";
import { count, textOutput } from "../../core/text";

const PIECE = 4 * 1024 ** 2;
const MOST_HITS = 1000;

export function parseHex(text: string): Uint8Array {
  const clean = text.replace(/0x|[\s,:-]/gi, "");
  if (!clean || clean.length % 2 || /[^\da-f]/i.test(clean))
    throw new ToolError("invalid_input", "These are not whole bytes in hex.", { fix: "Write pairs such as 89 50 4E 47." });
  return Uint8Array.from(clean.match(/../g)!, (pair) => parseInt(pair, 16));
}

const lower = (byte: number) => (byte >= 65 && byte <= 90 ? byte + 32 : byte);

/** Every start of the pattern, by the method of Knuth, Morris and Pratt, so no input makes it slow. */
export async function find(blob: Blob, pattern: Uint8Array, fold: boolean, signal: AbortSignal, step: (fraction: number) => void) {
  const map = fold ? lower : (byte: number) => byte;
  const wanted = pattern.map(map);
  const back = new Int32Array(wanted.length);
  for (let i = 1, k = 0; i < wanted.length; i++) {
    while (k && wanted[i] !== wanted[k]) k = back[k - 1];
    if (wanted[i] === wanted[k]) k++;
    back[i] = k;
  }
  const hits: number[] = [];
  let k = 0;
  for (let start = 0; start < blob.size; start += PIECE) {
    signal.throwIfAborted();
    step(start / blob.size);
    const bytes = new Uint8Array(await blob.slice(start, start + PIECE).arrayBuffer());
    for (let i = 0; i < bytes.length; i++) {
      const byte = map(bytes[i]);
      while (k && byte !== wanted[k]) k = back[k - 1];
      if (byte === wanted[k]) k++;
      if (k === wanted.length) {
        hits.push(start + i - k + 1);
        if (hits.length >= MOST_HITS) return { hits, more: true };
        k = back[k - 1];
      }
    }
  }
  return { hits, more: false };
}

export const run: RunTool = async (inputs, options, { signal, progress }) => {
  const [file] = (inputs.files ?? []) as FileItem[];
  if (!file) throw new ToolError("invalid_input", "There is no file yet.", { fix: "Add a file of any kind." });
  if (file.blob.size > 2 * 1024 ** 3) throw new ToolError("too_large", `${file.name} is over 2 GB.`, { fix: "Split it first." });
  const search = String(options.search);
  if (!search) throw new ToolError("invalid_input", "There is nothing to search for.", { fix: "Type some text or hex bytes." });
  const pattern = options.as === "hex" ? parseHex(search) : new TextEncoder().encode(search);
  if (pattern.length > 1000) throw new ToolError("too_large", "The search is over 1,000 bytes.", { fix: "Search for a shorter part." });
  const { hits, more } = await find(file.blob, pattern, options.as === "text" && Boolean(options.nocase), signal, (f) => progress(f, "Searching"));
  const facts = [more ? `First ${MOST_HITS.toLocaleString("en")} matches` : count(hits.length, "match", "matches")];
  return textOutput(JSON.stringify({ hits, length: pattern.length }), facts, "json");
};
