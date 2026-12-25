import type { OptionValues, Output, Sample } from "../../core/contract";

const looks = (name: string, options: OptionValues, pattern: RegExp): Sample => ({
  name,
  options,
  expect: (output: Output) => {
    if (output.kind !== "text" || !pattern.test(output.value)) throw new Error("Unexpected shape");
  },
});
const PEM =
  /^-----BEGIN PRIVATE KEY-----\n[\w+/=\n]+\n-----END PRIVATE KEY-----\n\n-----BEGIN PUBLIC KEY-----\n[\w+/=\n]+\n-----END PUBLIC KEY-----$/;

const samples: Sample[] = [
  looks("ed25519", {}, PEM),
  looks("p-256", { kind: "ec256" }, PEM),
  looks("rsa", { kind: "rsa2048" }, PEM),
  looks("jwk", { kind: "ec384", format: "jwk" }, /"crv": "P-384"/),
];
export default samples;
