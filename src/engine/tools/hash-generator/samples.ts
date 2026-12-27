import type { Output, Sample } from "../../core/contract";

const has =
  (label: string, value: string, fact = "") =>
  (output: Output) => {
    const row = output.kind === "record" && output.rows.find((row) => row.label === label);
    if (!row || row.value !== value || !output.facts.join().includes(fact)) throw new Error(`Unexpected: ${JSON.stringify(output)}`);
  };
const FOX = "The quick brown fox jumps over the lazy dog";
const FOX_SHA256 = "d7a8fbb307d7809469ca9abcb0082e4f8d5651e46d3cdb762d02d0bf37c9e592";

const samples: Sample[] = [
  { name: "makes MD5", inputs: { text: FOX }, expect: has("MD5", "9e107d9d372bb6826bd81d3542a419d6") },
  { name: "makes SHA-1", inputs: { text: FOX }, expect: has("SHA-1", "2fd4e1c67a2d28fced849ee1bb76e7391b93eb12") },
  { name: "makes SHA-256", inputs: { text: FOX }, options: { algorithm: "sha256" }, expect: has("SHA-256", FOX_SHA256) },
  { name: "makes SHA3-256", inputs: { text: "" }, expect: has("SHA3-256", "a7ffc6f8bf1ed76651c14756a061d662f580ff4de43b49fa82d80a4b80f8434a") },
  { name: "makes BLAKE3", inputs: { text: "" }, expect: has("BLAKE3", "af1349b9f5f9a1a6a0404dea36dcc9499bcb25c9adc112b7cc9a93cae41f3262") },
  { name: "makes CRC32", inputs: { text: FOX }, expect: has("CRC32", "414fa339") },
  { name: "writes Base64", inputs: { text: "" }, options: { format: "base64" }, expect: has("MD5", "1B2M2Y8AsgTpgAmY7PhCfg==") },
  {
    name: "signs with a key",
    inputs: { text: FOX },
    options: { key: "key" },
    expect: has("HMAC SHA-256", "f7bc83f430538424b13298e6aa6fb143ef4d59a14946175997479dbc2d1a3cd8"),
  },
  {
    name: "finds the matching kind",
    inputs: { text: FOX },
    options: { expected: `${FOX_SHA256.toUpperCase()}  fox.txt` },
    expect: has("SHA-256", FOX_SHA256, "Matches SHA-256"),
  },
  { name: "says when nothing matches", inputs: { text: FOX }, options: { expected: "abc" }, expect: has("SHA-256", FOX_SHA256, "Does not match") },
  {
    name: "reads the exact bytes of a file",
    inputs: { text: { name: "a.bin", blob: new Blob([new Uint8Array([0xef, 0xbb, 0xbf, 0x61])]) } },
    expect: has("CRC32", "3fbb7c3a"),
  },
  {
    name: "handles a large file",
    inputs: { text: { name: "zeros", blob: new Blob([new Uint8Array(20_000_000)]) } },
    options: { algorithm: "sha256" },
    expect: (output) => {
      if (output.kind !== "record" || output.facts[0] !== "19.1 MB") throw new Error(JSON.stringify(output));
    },
  },
  {
    name: "reads a hash with its kind in front",
    inputs: { text: FOX },
    options: { expected: `sha256:${FOX_SHA256}` },
    expect: has("SHA-256", FOX_SHA256, "Matches SHA-256"),
  },
];
export default samples;
