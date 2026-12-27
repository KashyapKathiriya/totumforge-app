import type { InputValue, Output, Sample } from "../../core/contract";

const text = "The quick brown fox jumps over the lazy dog";
const sha256 = "d7a8fbb307d7809469ca9abcb0082e4f8d5651e46d3cdb762d02d0bf37c9e592";
const md5 = "9e107d9d372bb6826bd81d3542a419d6";

const says = (name: string, expected: string, algorithm: string | null, file: InputValue = text): Sample => ({
  name,
  inputs: { file, expected },
  expect: (output: Output) => {
    if (output.kind !== "record") throw new Error("Not a record");
    const result = output.rows[0].value;
    if (result !== (algorithm ? "Matches" : "Does not match")) throw new Error(result);
    if (algorithm && output.rows[1].value !== algorithm) throw new Error(output.rows[1].value);
  },
});

const samples: Sample[] = [
  says("SHA-256", sha256, "SHA256"),
  says("MD5 in capitals", md5.toUpperCase(), "MD5"),
  says("SHA-1", "2fd4e1c67a2d28fced849ee1bb76e7391b93eb12", "SHA1"),
  says("CRC32", "414fa339", "CRC32"),
  says("integrity value", "sha256-16j7swfXgJRpypq8sAguT41WUeRtPNt2LQLQvzfJ5ZI=", "SHA256"),
  says("BSD line", `SHA256 (fox.txt) = ${sha256}`, "SHA256"),
  says("checksum list", `${"0".repeat(64)}  other.iso\n${sha256} *fox.txt`, "SHA256", { name: "fox.txt", blob: new Blob([text]) }),
  says("wrong line for this file", `${sha256}  other.iso\n${"0".repeat(64)}  fox.txt`, null, { name: "fox.txt", blob: new Blob([text]) }),
  says("mismatch", "0".repeat(64), null),
  { name: "no hash", inputs: { file: text, expected: "hello" }, error: "invalid_input" },
  { name: "empty", inputs: { file: text, expected: "" }, error: "invalid_input" },
  { name: "unknown kind", inputs: { file: text, expected: `SHA999 (x) = ${sha256}` }, error: "unsupported_format" },
  says("OpenSSL 3 line", `SHA2-256(fox.txt)= ${sha256}`, "SHA256"),
  says(
    "b2sum line",
    "BLAKE2b (fox.txt) = a8add4bdddfd93e4877d2746e62817b116364a1fa7bc148d95090bc7333b3673f82401cf7aa2e4cb1ecd90296e3f14cb5413f8ed77be73045b13914cdcd6a918",
    "BLAKE2b-512",
  ),
  says("BLAKE2b with a length", "BLAKE2b-256: 01718cec35cd3d796dd00020e0bfecb473ad23457d063b75eff29c0ffa2e58a9", "BLAKE2b-256"),
];
export default samples;
