import type { OptionValues, Output, Sample } from "../../core/contract";

/** The test case from RFC 4231, section 4.3. */
const MESSAGE = "what do ya want for nothing?";
const gives = (name: string, key: string, expect: string, options: OptionValues = {}): Sample => ({
  name,
  inputs: { message: MESSAGE, key },
  options,
  expect: (output: Output) => {
    const found = output.kind === "record" ? output.rows[0].value : output.kind;
    if (found !== expect) throw new Error(found);
  },
});
const SHA256 = "5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843";

const samples: Sample[] = [
  gives("text key", "Jefe", SHA256),
  gives("hex key", "4a656665", SHA256, { keyAs: "hex" }),
  gives("base64 key", "SmVmZQ==", SHA256, { keyAs: "base64" }),
  gives("base64 out", "Jefe", "W9zBRr9gdU5qBCQmCJV1x1oAPwidJzmDnexYuWTsOEM=", { output: "base64" }),
  gives("sha1", "Jefe", "effcdf6ae5eb2fa2d27416d5f184df9c259a7c79", { hash: "SHA-1" }),
  { name: "no key", inputs: { message: "a", key: "" }, error: "invalid_input" },
  { name: "bad hex", inputs: { message: "a", key: "xyz" }, options: { keyAs: "hex" }, error: "invalid_input" },
];
export default samples;
