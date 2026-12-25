import { ToolError } from "../../core/contract";
import { decodeBase64 } from "../../core/base64";

type Jwk = JsonWebKey & { kid?: string };
interface Method {
  key: RsaHashedImportParams | EcKeyImportParams | HmacImportParams | { name: string };
  verify: AlgorithmIdentifier | RsaPssParams | EcdsaParams;
}

function methodFor(alg: string): Method | null {
  const [, family, bits] = /^(HS|RS|PS|ES)(256|384|512)$/.exec(alg) ?? [];
  const hash = `SHA-${bits}`;
  switch (family) {
    case "HS":
      return { key: { name: "HMAC", hash }, verify: "HMAC" };
    case "RS":
      return { key: { name: "RSASSA-PKCS1-v1_5", hash }, verify: "RSASSA-PKCS1-v1_5" };
    case "PS":
      return { key: { name: "RSA-PSS", hash }, verify: { name: "RSA-PSS", saltLength: Number(bits) / 8 } };
    case "ES":
      return { key: { name: "ECDSA", namedCurve: { 256: "P-256", 384: "P-384", 512: "P-521" }[bits]! }, verify: { name: "ECDSA", hash } };
    default:
      return alg === "EdDSA" || alg === "Ed25519" ? { key: { name: "Ed25519" }, verify: "Ed25519" } : null;
  }
}

const wrongKey = (alg: string, details?: string) =>
  new ToolError("invalid_input", `This key does not work for ${alg}.`, {
    fix: alg.startsWith("HS") ? "Use the shared secret." : "Use the public key, as PEM text that starts with BEGIN PUBLIC KEY, or as JWK.",
    details,
  });

function readJwk(text: string, kid: unknown): Jwk {
  const value = JSON.parse(text) as Jwk & { keys?: Jwk[] };
  // A key set holds several keys, and the token names one of them.
  return value.keys ? (value.keys.find((key) => key.kid === kid) ?? value.keys[0]) : value;
}

/** Checks a signature. Returns null when this kind of signature cannot be checked here. */
export async function verify(
  header: { alg?: unknown; kid?: unknown },
  signed: string,
  signature: Uint8Array<ArrayBuffer>,
  key: string,
  isBase64: boolean,
): Promise<boolean | null> {
  const alg = String(header.alg);
  const method = methodFor(alg);
  if (!method) return null;
  // Web Crypto only exists on secure pages, which includes localhost.
  if (!globalThis.crypto?.subtle)
    throw new ToolError("browser_unsupported", "This browser checks signatures only on secure pages.", {
      fix: "Open the app on localhost or over https.",
    });
  let imported: CryptoKey;
  try {
    if (key.trimStart().startsWith("{")) {
      // Fields such as "use" can forbid what is asked here, so only the key itself is kept.
      const { kty, k, n, e, crv, x, y } = readJwk(key, header.kid);
      const bare = Object.fromEntries(Object.entries({ kty, k, n, e, crv, x, y }).filter(([, value]) => value !== undefined));
      imported = await crypto.subtle.importKey("jwk", bare as JsonWebKey, method.key, false, ["verify"]);
    } else if (alg.startsWith("HS")) {
      const secret = isBase64 ? decodeBase64(key) : new TextEncoder().encode(key);
      imported = await crypto.subtle.importKey("raw", secret, method.key, false, ["verify"]);
    } else {
      const pem = /-----BEGIN PUBLIC KEY-----([\s\S]+?)-----END PUBLIC KEY-----/.exec(key);
      if (!pem) throw new Error("No public key found");
      imported = await crypto.subtle.importKey("spki", decodeBase64(pem[1]), method.key, false, ["verify"]);
    }
  } catch (error) {
    throw wrongKey(alg, error instanceof Error ? error.message : undefined);
  }
  return crypto.subtle.verify(method.verify, imported, signature, new TextEncoder().encode(signed));
}
