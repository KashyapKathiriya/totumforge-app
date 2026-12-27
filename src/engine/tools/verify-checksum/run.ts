import {
  createBLAKE2b,
  createBLAKE3,
  createCRC32,
  createMD4,
  createMD5,
  createSHA1,
  createSHA224,
  createSHA256,
  createSHA3,
  createSHA384,
  createSHA512,
  type IHasher,
} from "hash-wasm";
import { ToolError, type RecordRow, type RunTool } from "../../core/contract";
import { formatBytes, isEngineFile } from "../../core/files";
import { count } from "../../core/text";
import { readExpected, type Expected } from "./expected";

interface Algorithm {
  name: string;
  /** Length of the digest in hex characters. */
  length: number;
  create: () => Promise<IHasher>;
}
/** The likeliest of each length comes first. */
const ALGORITHMS: Algorithm[] = [
  { name: "CRC32", length: 8, create: () => createCRC32() },
  { name: "MD5", length: 32, create: createMD5 },
  { name: "MD4", length: 32, create: createMD4 },
  { name: "SHA1", length: 40, create: createSHA1 },
  { name: "SHA224", length: 56, create: createSHA224 },
  { name: "SHA3-224", length: 56, create: () => createSHA3(224) },
  { name: "SHA256", length: 64, create: createSHA256 },
  { name: "SHA3-256", length: 64, create: () => createSHA3(256) },
  { name: "BLAKE3", length: 64, create: () => createBLAKE3() },
  { name: "BLAKE2b-256", length: 64, create: () => createBLAKE2b(256) },
  { name: "SHA384", length: 96, create: createSHA384 },
  { name: "SHA3-384", length: 96, create: () => createSHA3(384) },
  { name: "SHA512", length: 128, create: createSHA512 },
  { name: "SHA3-512", length: 128, create: () => createSHA3(512) },
  { name: "BLAKE2b-512", length: 128, create: () => createBLAKE2b(512) },
];
/** OpenSSL writes "SHA2-256", and b2sum writes "BLAKE2b" for its 512 bits. */
const plain = (name: string) =>
  name
    .toUpperCase()
    .replace(/[^A-Z\d]/g, "")
    .replace(/^SHA2(?=224|256|384|512)/, "SHA")
    .replace(/^BLAKE2B$/, "BLAKE2B512");
const baseOf = (path: string) => path.split(/[/\\]/).pop()!.toLowerCase();

export const run: RunTool = async (inputs, _options, { signal, progress }) => {
  const input = inputs.file ?? "";
  const file = isEngineFile(input) ? input : undefined;
  const blob = file ? file.blob : new Blob([String(input)]);
  const all = readExpected(String(inputs.expected ?? ""));

  // A checksum file lists many files. The line for this file is the one to use.
  const named = file ? all.filter((one) => one.name && baseOf(one.name) === baseOf(file.name)) : [];
  const wanted = named.length ? named : all;
  const candidates = ALGORITHMS.filter((algorithm) =>
    wanted.some((one) => one.hex.length === algorithm.length && (!one.algorithm || plain(one.algorithm) === plain(algorithm.name))),
  );
  if (!candidates.length) {
    const [first] = wanted;
    throw new ToolError("unsupported_format", `No supported hash is named ${first.algorithm} with ${first.hex.length} hex digits.`, {
      fix: "Paste an MD5, SHA-1, SHA-2, SHA-3, BLAKE or CRC32 value.",
    });
  }

  const hashers = await Promise.all(candidates.map(({ create }) => create()));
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
  const digests = hashers.map((hasher) => hasher.digest());

  let found: { algorithm: Algorithm; line: Expected } | undefined;
  for (const [i, algorithm] of candidates.entries()) {
    const line = wanted.find((one) => one.hex === digests[i] && (!one.algorithm || plain(one.algorithm) === plain(algorithm.name)));
    if (line) {
      found = { algorithm, line };
      break;
    }
  }

  const rows: RecordRow[] = [
    found
      ? { label: "Result", value: "Matches", tone: "good" }
      : { label: "Result", value: "Does not match", note: "Changed, damaged or the wrong file", tone: "bad" },
  ];
  if (found) {
    rows.push({ label: "Algorithm", value: found.algorithm.name });
    rows.push({ label: "Hash", value: found.line.hex });
    if (found.line.name) rows.push({ label: "Listed as", value: found.line.name });
  } else {
    if (wanted.length === 1) rows.push({ label: "Expected", value: wanted[0].hex });
    // Without a match the algorithm cannot be known, so every one of that length is shown.
    for (const [i, { name }] of candidates.entries()) rows.push({ label: name, value: digests[i] });
  }
  if (file) rows.push({ label: "File", value: file.name });
  const facts = [found ? `Matches ${found.algorithm.name}` : "Does not match", formatBytes(blob.size)];
  if (all.length > 1) facts.push(named.length ? "Used the line for this file" : `Compared with ${count(all.length, "line")}`);
  return { kind: "record", rows, facts };
};
