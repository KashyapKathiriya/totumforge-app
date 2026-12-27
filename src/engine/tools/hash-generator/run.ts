import {
  createBLAKE3,
  createCRC32,
  createHMAC,
  createMD5,
  createSHA1,
  createSHA256,
  createSHA3,
  createSHA384,
  createSHA512,
  type IHasher,
} from "hash-wasm";
import type { RecordRow, RunTool } from "../../core/contract";
import { encodeBase64 } from "../../core/base64";
import { formatBytes, isEngineFile } from "../../core/files";

interface Algorithm {
  name: string;
  create: () => Promise<IHasher>;
  note?: string;
  /** HMAC is only defined for ordinary hashes. */
  noKey?: boolean;
}
const ALGORITHMS: Record<string, Algorithm> = {
  sha256: { name: "SHA-256", create: createSHA256 },
  sha384: { name: "SHA-384", create: createSHA384 },
  sha512: { name: "SHA-512", create: createSHA512 },
  "sha3-256": { name: "SHA3-256", create: () => createSHA3(256) },
  "sha3-512": { name: "SHA3-512", create: () => createSHA3(512) },
  blake3: { name: "BLAKE3", create: () => createBLAKE3(), noKey: true },
  sha1: { name: "SHA-1", create: createSHA1, note: "Weak" },
  md5: { name: "MD5", create: createMD5, note: "Weak" },
  crc32: { name: "CRC32", create: () => createCRC32(), note: "Only finds accidents", noKey: true },
};

export const run: RunTool = async (inputs, options, { signal, progress }) => {
  const input = inputs.text ?? "";
  const blob = isEngineFile(input) ? input.blob : new Blob([String(input)]);
  const key = String(options.key);
  const chosen = Object.entries(ALGORITHMS).filter(([id, { noKey }]) => (options.algorithm === "all" || options.algorithm === id) && !(key && noKey));
  const hashers = await Promise.all(chosen.map(([, { create }]) => (key ? createHMAC(create(), key) : create())));
  for (const hasher of hashers) hasher.init();

  // The file is read in pieces, so its size does not matter.
  const reader = blob.stream().getReader();
  let read = 0;
  for (let piece = await reader.read(); !piece.done; piece = await reader.read()) {
    signal.throwIfAborted();
    for (const hasher of hashers) hasher.update(piece.value);
    read += piece.value.length;
    progress(read / blob.size, "Reading");
  }

  // Published hashes often come as a line with the file name after or before them, or as "sha256:…" and "sha256-…".
  const expected = String(options.expected)
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .flatMap((word) => [word, word.replace(/^(?:sha|md|blake|crc)[\da-z-]*?[:-](?=[\w+/]{8,}=*$)/i, "")]);
  let match: string | undefined;
  const rows = chosen.map(([, { name, note }], i): RecordRow => {
    const hex = hashers[i].digest();
    const base64 = encodeBase64(Uint8Array.from(hex.match(/../g)!, (pair) => parseInt(pair, 16)));
    const same = expected.some((word) => word.toLowerCase() === hex || word === base64);
    if (same) match = name;
    return {
      label: key ? `HMAC ${name}` : name,
      value: options.format === "base64" ? base64 : hex,
      note: same ? "Matches" : note,
      ...(same ? { tone: "good" as const } : {}),
    };
  });
  return {
    kind: "record",
    rows,
    facts: [...(expected.length ? [match ? `Matches ${match}` : "Does not match"] : []), formatBytes(blob.size)],
  };
};
