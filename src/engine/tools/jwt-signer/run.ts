import { ToolError, type RunTool } from "../../core/contract";
import { readJsonText, writeJsonText, type JsonText } from "../../core/json";
import { textOutput } from "../../core/text";

const ALGORITHMS: Record<
  string,
  { importing: AlgorithmIdentifier | RsaHashedImportParams | EcKeyImportParams | HmacImportParams; signing: AlgorithmIdentifier | EcdsaParams }
> = {
  HS256: { importing: { name: "HMAC", hash: "SHA-256" }, signing: "HMAC" },
  HS384: { importing: { name: "HMAC", hash: "SHA-384" }, signing: "HMAC" },
  HS512: { importing: { name: "HMAC", hash: "SHA-512" }, signing: "HMAC" },
  RS256: { importing: { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, signing: "RSASSA-PKCS1-v1_5" },
  ES256: { importing: { name: "ECDSA", namedCurve: "P-256" }, signing: { name: "ECDSA", hash: "SHA-256" } },
  EdDSA: { importing: { name: "Ed25519" }, signing: { name: "Ed25519" } },
};
const encode = (bytes: Uint8Array) =>
  btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join(""))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
const part = (json: string) => encode(new TextEncoder().encode(json));

async function readKey(text: string, alg: string) {
  const { importing } = ALGORITHMS[alg];
  if (alg.startsWith("HS")) {
    if (!text) throw new ToolError("invalid_input", "The secret is empty.", { fix: "Type the secret to sign with." });
    return crypto.subtle.importKey("raw", new TextEncoder().encode(text), importing, false, ["sign"]);
  }
  const body = /-----BEGIN PRIVATE KEY-----([\s\S]+?)-----END PRIVATE KEY-----/.exec(text)?.[1];
  const fix = "Paste an unencrypted PKCS #8 key that begins “BEGIN PRIVATE KEY”.";
  if (!body) throw new ToolError("invalid_input", `${alg} signs with a private key.`, { fix });
  try {
    return await crypto.subtle.importKey(
      "pkcs8",
      Uint8Array.from(atob(body.replace(/\s/g, "")), (c) => c.charCodeAt(0)),
      importing,
      false,
      ["sign"],
    );
  } catch (error) {
    throw new ToolError("invalid_input", `This key cannot sign ${alg} tokens.`, { fix, details: String(error) });
  }
}

export const run: RunTool = async (inputs, options) => {
  let claims: unknown;
  try {
    claims = JSON.parse(String(inputs.payload ?? ""));
  } catch (error) {
    throw new ToolError("invalid_input", "The claims are not valid JSON.", { fix: 'Write an object such as {"sub": "42"}.', details: String(error) });
  }
  if (typeof claims !== "object" || claims === null || Array.isArray(claims))
    throw new ToolError("invalid_input", "The claims have to be one object.", { fix: "Put the values between { and }." });
  const alg = String(options.alg);
  const now = Math.floor(Date.now() / 1000);
  // Kept as written, so that the digits of a long id are not rounded in the token.
  const written = readJsonText(String(inputs.payload)) as { map: [string, JsonText][] };
  const payload = new Map(written.map.map(([name, value]) => [JSON.parse(name) as string, value]));
  if (options.issued && (payload.get("iat") ?? "null") === "null") payload.set("iat", String(now));
  if (options.expires !== "none") payload.set("exp", String(now + Number(options.expires)));
  const map = [...payload].map(([name, value]): [string, JsonText] => [JSON.stringify(name), value]);
  const signed = `${part(JSON.stringify({ alg, typ: "JWT" }))}.${part(writeJsonText({ map }, ""))}`;
  const key = await readKey(String(inputs.key ?? "").trim(), alg);
  const signature = await crypto.subtle.sign(ALGORITHMS[alg].signing, key, new TextEncoder().encode(signed));
  const facts = [alg, options.expires === "none" && !payload.has("exp") ? "Never expires" : "Has an expiry time"];
  return { ...textOutput(`${signed}.${encode(new Uint8Array(signature))}`, facts), wrap: true };
};
