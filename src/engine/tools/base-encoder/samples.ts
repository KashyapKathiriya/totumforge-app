import type { Sample } from "../../core/contract";

const both = (base: string, plain: string, coded: string): Sample[] => [
  { name: `${base}: ${plain}`, inputs: { text: plain }, options: { base, mode: "encode" }, expect: coded },
  { name: `${base}: ${coded}`, inputs: { text: coded }, options: { base, mode: "decode" }, expect: plain },
];

const samples: Sample[] = [
  ...both("hex", "Hi é", "486920c3a9"),
  ...both("binary", "Hi", "01001000 01101001"),
  ...both("base32", "foobar", "MZXW6YTBOI======"),
  ...both("base58", "Hello World!", "2NEpo7TZRRrLZSi2U"),
  ...both("base58", "\0\0a", "112g"),
  ...both("base62", "a", "1Z"),
  ...both("base85", "Man is", "9jqo^Bla"),
  ...both("base85", "\0\0\0\0", "z"),
  ...both("base32", "", ""),
  { name: "bad hex", inputs: { text: "abc" }, options: { mode: "decode" }, error: "invalid_input" },
  { name: "not text", inputs: { text: "ff" }, options: { mode: "decode" }, error: "invalid_input" },
  { name: "base32 cut short", inputs: { text: "MZX" }, options: { base: "base32", mode: "decode" }, error: "invalid_input" },
  { name: "keeps a byte order mark", inputs: { text: "efbbbf41" }, options: { mode: "decode" }, expect: "\ufeffA" },
];
export default samples;
