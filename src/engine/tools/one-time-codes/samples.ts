import type { OptionValues, Output, Sample } from "../../core/contract";

/* The test keys of RFC 4226 and RFC 6238: the digits 1234567890 repeated, in Base32. */
const KEY = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";
const KEY256 = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQGEZA";
const has = (name: string, secret: string, options: OptionValues, part: string): Sample => ({
  name,
  inputs: { secret },
  options,
  expect: (output: Output) => {
    if (output.kind !== "text" || !output.value.includes(part)) throw new Error(output.kind === "text" ? output.value : output.kind);
  },
});

const samples: Sample[] = [
  has("RFC 6238 SHA-1", KEY, { digits: "8", time: "59" }, "Code: 94287082"),
  has("RFC 6238 SHA-256", KEY256, { digits: "8", time: "59", algorithm: "SHA-256" }, "Code: 46119246"),
  has("RFC 6238 later", KEY, { digits: "8", time: "1111111109" }, "Code: 07081804"),
  has("RFC 4226 counter 0", KEY, { type: "hotp" }, "Code: 755224"),
  has("RFC 4226 counter 1", KEY, { type: "hotp", counter: 1 }, "Code: 287082"),
  has("reads a link", `otpauth://hotp/Shop:asha?secret=${KEY}&counter=2`, {}, "Account: Shop:asha\nCode: 359152"),
  has("spaces and lower case", "jbsw y3dp ehpk 3pxp", {}, "Code: "),
  { name: "empty", inputs: { secret: "" }, error: "invalid_input" },
  { name: "not Base32", inputs: { secret: "hello!" }, error: "invalid_input" },
  { name: "bad link", inputs: { secret: "otpauth://xotp/a?secret=AA" }, error: "invalid_input" },
];
export default samples;
