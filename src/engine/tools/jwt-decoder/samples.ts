import type { Output, Sample } from "../../core/contract";
import { encodeBase64 } from "../../core/base64";
import tool from "./tool";

const [input] = tool.inputs;
const TOKEN = input.kind === "text" ? input.sample : "";
const SECRET = "your-256-bit-secret";

const url = (bytes: Uint8Array) => encodeBase64(bytes).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const encode = (value: unknown) => url(new TextEncoder().encode(JSON.stringify(value)));
const unsigned = (payload: object, header: object = { alg: "none" }) => `${encode(header)}.${encode(payload)}.`;

const says =
  (label: string, text: string, fact = "") =>
  (output: Output) => {
    const row = output.kind === "record" && output.rows.find((row) => row.label === label);
    if (!row || !row.value.includes(text) || !output.facts.join().includes(fact))
      throw new Error(`Expected ${label} to say ${text}: ${JSON.stringify(output)}`);
  };

/** A token signed with a new key pair, and its public key in both forms. */
async function signed(alg: string, algorithm: RsaHashedKeyGenParams | EcKeyGenParams, how: AlgorithmIdentifier | RsaPssParams | EcdsaParams) {
  const pair = (await crypto.subtle.generateKey(algorithm, true, ["sign", "verify"])) as CryptoKeyPair;
  const body = `${encode({ alg, kid: "k1" })}.${encode({ sub: "tool" })}`;
  const signature = await crypto.subtle.sign(how, pair.privateKey, new TextEncoder().encode(body));
  const spki = encodeBase64(new Uint8Array(await crypto.subtle.exportKey("spki", pair.publicKey)));
  const jwk = { ...(await crypto.subtle.exportKey("jwk", pair.publicKey)), kid: "k1" };
  return {
    text: `${body}.${url(new Uint8Array(signature))}`,
    pem: `-----BEGIN PUBLIC KEY----- ${spki} -----END PUBLIC KEY-----`,
    jwks: JSON.stringify({ keys: [{ kid: "k0" }, jwk] }),
  };
}

const samples = async (): Promise<Sample[]> => {
  const rsa = { modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" };
  const rs = await signed("RS256", { name: "RSASSA-PKCS1-v1_5", ...rsa }, "RSASSA-PKCS1-v1_5");
  const ps = await signed("PS256", { name: "RSA-PSS", ...rsa }, { name: "RSA-PSS", saltLength: 32 });
  const es = await signed("ES256", { name: "ECDSA", namedCurve: "P-256" }, { name: "ECDSA", hash: "SHA-256" });
  return [
    { name: "reads the claims", inputs: { text: `Bearer ${TOKEN}` }, expect: says("Name", "John Doe", "Never expires") },
    { name: "shows times in words", inputs: { text: TOKEN }, expect: says("Issued", "years ago") },
    { name: "checks a shared secret", inputs: { text: TOKEN }, options: { key: SECRET }, expect: says("Signature", "valid for this key") },
    {
      name: "takes the secret as Base64",
      inputs: { text: TOKEN },
      options: { key: btoa(SECRET), base64: true },
      expect: says("Signature", "valid for"),
    },
    { name: "sees a wrong secret", inputs: { text: TOKEN }, options: { key: "wrong" }, expect: says("Signature", "does not match") },
    { name: "checks RS256 with PEM", inputs: { text: rs.text }, options: { key: rs.pem }, expect: says("Signature", "valid for") },
    { name: "checks RS256 with a key set", inputs: { text: rs.text }, options: { key: rs.jwks }, expect: says("Signature", "valid for") },
    { name: "checks PS256", inputs: { text: ps.text }, options: { key: ps.pem }, expect: says("Signature", "valid for") },
    { name: "checks ES256", inputs: { text: es.text }, options: { key: es.pem }, expect: says("Signature", "valid for") },
    { name: "sees an expired token", inputs: { text: unsigned({ exp: 1000 }) }, expect: says("Expires", "ago", "Expired") },
    { name: "sees a token for later", inputs: { text: unsigned({ nbf: 9e9 }) }, expect: says("Valid from", "in ", "Not valid yet") },
    { name: "warns about a missing signature", inputs: { text: unsigned({}) }, expect: says("Signature", "Anyone could") },
    { name: "does not mistake odd claim names", inputs: { text: unsigned({ constructor: "x" }) }, expect: says("constructor", "x") },
    { name: "rejects a key of the wrong kind", inputs: { text: rs.text }, options: { key: "secret" }, error: "invalid_input" },
    { name: "rejects an encrypted token", inputs: { text: "a.b.c.d.e" }, error: "unsupported_format" },
    { name: "rejects other text", inputs: { text: "hello" }, error: "invalid_input" },
    { name: "rejects a cut token", inputs: { text: "eyJhbGciOi.eyJz.x" }, error: "invalid_input" },
    { name: "expiry written as text", inputs: { text: unsigned({ exp: "1516239022" }) }, expect: says("exp", "1516239022", "not a number") },
    {
      name: "long id keeps its digits",
      inputs: { text: `${encode({ alg: "none" })}.${url(new TextEncoder().encode('{"id":12345678901234567890}'))}.` },
      expect: says("id", "12345678901234567890"),
    },
  ];
};
export default samples;
