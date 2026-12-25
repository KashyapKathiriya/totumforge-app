import type { OptionValues, Output, Sample } from "../../core/contract";
import { KEYS } from "./sample-keys";

const gives = (name: string, key: string, options: OptionValues, expect: string): Sample => ({ name, inputs: { key }, options, expect });
const jwk = (value: object) => JSON.stringify(value);
const { rsa, ec, ed } = KEYS;

const samples: Sample[] = [
  gives("RSA PEM from JWK", jwk(rsa.jwk), { to: "pem" }, rsa.pkcs8),
  gives("RSA to PKCS#1", rsa.pkcs8, { to: "legacy" }, rsa.pkcs1),
  gives("PKCS#1 to PKCS#8", rsa.pkcs1, { to: "pem" }, rsa.pkcs8),
  gives("RSA public", rsa.pkcs8, { to: "pem", publicOnly: true }, rsa.spki),
  gives("RSA PKCS#1 public", rsa.pub1, { to: "pem" }, rsa.spki),
  gives("EC to SEC1", ec.pkcs8, { to: "legacy" }, ec.sec1),
  gives("SEC1 to PKCS#8", ec.sec1, { to: "pem" }, ec.pkcs8),
  gives("EC public", jwk(ec.jwk), { to: "pem", publicOnly: true }, ec.spki),
  gives("Ed25519 round trip", ed.pkcs8, { to: "pem" }, ed.pkcs8),
  gives("Ed25519 public from private", ed.pkcs8, { to: "pem", publicOnly: true }, ed.spki),
  {
    name: "SSH and back",
    inputs: { key: rsa.spki },
    options: { to: "ssh", comment: "me" },
    expect: async (output: Output) => {
      if (output.kind !== "text" || !output.value.startsWith("ssh-rsa AAAAB3NzaC1yc2E") || !output.value.endsWith(" me")) throw new Error("Bad SSH");
      const { parseKey, writePem } = await import("./keys");
      if (writePem(parseKey(output.value), "pkcs8") !== rsa.spki) throw new Error("Did not come back");
    },
  },
  {
    name: "a DER file",
    inputs: { key: ec.spki },
    options: { to: "der" },
    expect: (output) => {
      if (output.kind !== "file" || output.file.blob.size !== 91) throw new Error("Bad DER");
    },
  },
  { name: "not a key", inputs: { key: "hello world" }, error: "invalid_input" },
  {
    name: "encrypted",
    inputs: { key: "-----BEGIN ENCRYPTED PRIVATE KEY-----\nAAAA\n-----END ENCRYPTED PRIVATE KEY-----" },
    error: "password_required",
  },
  { name: "empty", inputs: { key: "" }, error: "invalid_input" },
];
export default samples;
