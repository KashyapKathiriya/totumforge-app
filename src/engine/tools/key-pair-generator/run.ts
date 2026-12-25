import { ToolError, type RunTool } from "../../core/contract";
import { textOutput } from "../../core/text";

const rsa = (modulusLength: number): RsaHashedKeyGenParams => ({
  name: "RSASSA-PKCS1-v1_5",
  modulusLength,
  publicExponent: new Uint8Array([1, 0, 1]),
  hash: "SHA-256",
});
const KINDS: Record<string, { name: string; params: AlgorithmIdentifier | RsaHashedKeyGenParams | EcKeyGenParams }> = {
  ed25519: { name: "Ed25519", params: { name: "Ed25519" } },
  ec256: { name: "ECDSA P-256", params: { name: "ECDSA", namedCurve: "P-256" } },
  ec384: { name: "ECDSA P-384", params: { name: "ECDSA", namedCurve: "P-384" } },
  rsa2048: { name: "RSA 2048", params: rsa(2048) },
  rsa4096: { name: "RSA 4096", params: rsa(4096) },
};
const pem = (label: string, data: ArrayBuffer) =>
  `-----BEGIN ${label}-----\n${btoa(String.fromCharCode(...new Uint8Array(data))).replace(/.{64}(?=.)/g, "$&\n")}\n-----END ${label}-----`;

export const run: RunTool = async (_, options) => {
  const kind = KINDS[String(options.kind)];
  let pair: CryptoKeyPair;
  try {
    pair = (await crypto.subtle.generateKey(kind.params, true, ["sign", "verify"])) as CryptoKeyPair;
  } catch (error) {
    throw new ToolError("browser_unsupported", `This browser cannot make ${kind.name} keys.`, {
      fix: "Pick another kind, or update the browser.",
      details: String(error),
    });
  }
  let text: string;
  if (options.format === "jwk") {
    const [privateKey, publicKey] = await Promise.all([
      crypto.subtle.exportKey("jwk", pair.privateKey),
      crypto.subtle.exportKey("jwk", pair.publicKey),
    ]);
    text = JSON.stringify({ private: privateKey, public: publicKey }, null, 2);
  } else {
    const [privateKey, publicKey] = await Promise.all([
      crypto.subtle.exportKey("pkcs8", pair.privateKey),
      crypto.subtle.exportKey("spki", pair.publicKey),
    ]);
    text = `${pem("PRIVATE KEY", privateKey)}\n\n${pem("PUBLIC KEY", publicKey)}`;
  }
  return textOutput(text, [kind.name, "Keep the private key to yourself"], options.format === "jwk" ? "json" : "plain");
};
