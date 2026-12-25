import { ToolError } from "../../core/contract";
import { bits, integer, join, octets, oid, read, same, sequence, trim, write, type Node } from "./der";

export type Curve = "P-256" | "P-384" | "P-521";
export type Key =
  /** n, e, then d, p, q, dp, dq, qi when private. */
  | { type: "rsa"; values: Uint8Array[] }
  | { type: "ec"; curve: Curve; x?: Uint8Array; y?: Uint8Array; d?: Uint8Array }
  | { type: "ed25519"; x?: Uint8Array; d?: Uint8Array };

const RSA = "1.2.840.113549.1.1.1";
const EC = "1.2.840.10045.2.1";
const ED = "1.3.101.112";
const CURVES: Record<Curve, { oid: string; size: number; ssh: string }> = {
  "P-256": { oid: "1.2.840.10045.3.1.7", size: 32, ssh: "nistp256" },
  "P-384": { oid: "1.3.132.0.34", size: 48, ssh: "nistp384" },
  "P-521": { oid: "1.3.132.0.35", size: 66, ssh: "nistp521" },
};
const RSA_FIELDS = ["n", "e", "d", "p", "q", "dp", "dq", "qi"];

const fail = (message: string, fix: string) => new ToolError("invalid_input", message, { fix });
const unsupported = (what: string) =>
  new ToolError("unsupported_format", `${what} is not supported.`, { fix: "Use an RSA, P-256, P-384, P-521 or Ed25519 key." });

const toBase64 = (bytes: Uint8Array) => btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join(""));
const fromBase64 = (text: string) => {
  const clean = text.replace(/\s/g, "").replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(clean), (c) => c.charCodeAt(0));
};
const toUrl = (bytes: Uint8Array) => toBase64(bytes).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const pad = (bytes: Uint8Array, size: number) => {
  const value = trim(bytes);
  return value.length >= size ? value : join(new Uint8Array(size - value.length), value);
};
const is = (node: Node | undefined, dotted: string) => !!node && node.tag === 0x06 && same(node.body, oid(dotted).subarray(2));
const curveOf = (node: Node | undefined) => {
  const curve = (Object.keys(CURVES) as Curve[]).find((name) => is(node, CURVES[name].oid));
  if (!curve) throw unsupported("This elliptic curve");
  return curve;
};
const inside = (node: Node | undefined, tag: number) => {
  if (!node || node.tag !== tag) throw new Error("Unexpected structure");
  return read(node.body);
};
const need = (node: Node | undefined, tag: number) => {
  if (!node || node.tag !== tag) throw new Error("Unexpected structure");
  return node.body;
};

function point(curve: Curve, bytes: Uint8Array) {
  const { size } = CURVES[curve];
  if (bytes[0] !== 4 || bytes.length !== 1 + 2 * size) throw unsupported("A compressed or damaged curve point");
  return { x: bytes.slice(1, 1 + size), y: bytes.slice(1 + size) };
}

const rsaFromNumbers = (parts: Node[]): Key => ({ type: "rsa", values: parts.map((part) => trim(need(part, 0x02))) });

function sec1(body: Node[], curve?: Curve): Key {
  const d = need(body[1], 0x04);
  const parameters = body.find((node) => node.tag === 0xa0);
  const found = curve ?? curveOf(parameters && read(parameters.body)[0]);
  const open = body.find((node) => node.tag === 0xa1);
  const where = open ? point(found, need(read(open.body)[0], 0x03).subarray(1)) : {};
  return { type: "ec", curve: found, d: pad(d, CURVES[found].size), ...where };
}

function fromDer(bytes: Uint8Array): Key {
  const top = inside(read(bytes)[0], 0x30);
  const [first, second, third] = top;
  if (first?.tag === 0x30) {
    // SubjectPublicKeyInfo
    const [algorithm, parameters] = read(first.body);
    const data = need(second, 0x03).subarray(1);
    if (is(algorithm, RSA)) return rsaFromNumbers(inside(read(data)[0], 0x30));
    if (is(algorithm, EC)) {
      const curve = curveOf(parameters);
      return { type: "ec", curve, ...point(curve, data) };
    }
    if (is(algorithm, ED)) return { type: "ed25519", x: data.slice() };
    throw unsupported("This kind of key");
  }
  if (first?.tag === 0x02 && second?.tag === 0x30) {
    // PKCS#8
    const [algorithm, parameters] = read(second.body);
    const data = need(third, 0x04);
    if (is(algorithm, RSA)) return fromDer(data);
    if (is(algorithm, EC)) return sec1(inside(read(data)[0], 0x30), curveOf(parameters));
    if (is(algorithm, ED)) return { type: "ed25519", d: need(read(data)[0], 0x04).slice() };
    throw unsupported("This kind of key");
  }
  if (first?.tag === 0x02 && second?.tag === 0x04) return sec1(top);
  // PKCS#1
  if (top.length === 2 && top.every((node) => node.tag === 0x02)) return rsaFromNumbers(top);
  if (top.length >= 9 && top.slice(0, 9).every((node) => node.tag === 0x02)) return rsaFromNumbers(top.slice(1, 9));
  throw new Error("Unknown structure");
}

function fromJwk(text: string): Key {
  let jwk = JSON.parse(text) as Record<string, unknown>;
  if (Array.isArray(jwk.keys)) jwk = jwk.keys[0] as Record<string, unknown>;
  const get = (name: string) => {
    if (typeof jwk?.[name] !== "string") throw fail(`The JWK has no “${name}”.`, "Paste the whole key.");
    return fromBase64(jwk[name]);
  };
  const isPrivate = typeof jwk?.d === "string";
  if (jwk?.kty === "RSA") return { type: "rsa", values: RSA_FIELDS.slice(0, isPrivate ? 8 : 2).map(get) };
  if (jwk?.kty === "EC") {
    const curve = jwk.crv as Curve;
    if (!Object.hasOwn(CURVES, curve)) throw unsupported("This elliptic curve");
    return { type: "ec", curve, x: get("x"), y: get("y"), d: isPrivate ? get("d") : undefined };
  }
  if (jwk?.kty === "OKP" && jwk.crv === "Ed25519") return { type: "ed25519", x: get("x"), d: isPrivate ? get("d") : undefined };
  throw unsupported("This kind of JWK");
}

/** The fields of an SSH key, each a length and then that many bytes. */
function sshFields(bytes: Uint8Array) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const fields: Uint8Array[] = [];
  for (let at = 0; at < bytes.length;) {
    const length = view.getUint32(at);
    if (at + 4 + length > bytes.length) throw new Error("Cut off");
    fields.push(bytes.slice(at + 4, at + 4 + length));
    at += 4 + length;
  }
  return fields;
}

function fromSsh(data: string): Key {
  const [name, a, b] = sshFields(fromBase64(data));
  const kind = new TextDecoder().decode(name);
  if (kind === "ssh-rsa") return { type: "rsa", values: [trim(b), trim(a)] };
  if (kind === "ssh-ed25519") return { type: "ed25519", x: a };
  const curve = (Object.keys(CURVES) as Curve[]).find((c) => kind === `ecdsa-sha2-${CURVES[c].ssh}`);
  if (curve) return { type: "ec", curve, ...point(curve, b) };
  throw unsupported("This kind of SSH key");
}

export function parseKey(input: string | Uint8Array): Key {
  try {
    if (typeof input !== "string") {
      if (input[0] === 0x30) return fromDer(input);
      input = new TextDecoder().decode(input);
    }
    const text = input.trim();
    if (text.startsWith("{")) return fromJwk(text);
    const ssh = /(?:ssh-rsa|ssh-ed25519|ecdsa-sha2-nistp\d+)\s+([A-Za-z0-9+/=]+)/.exec(text);
    if (ssh && !text.includes("-----BEGIN")) return fromSsh(ssh[1]);
    const pem = /-----BEGIN ([A-Z0-9 ]+)-----([\s\S]*?)-----END \1-----/.exec(text);
    if (pem) {
      const [, label, body] = pem;
      if (label.includes("CERTIFICATE")) throw fail("This is a certificate, not a key.", "Use the certificate decoder, or paste a key.");
      if (label.includes("ENCRYPTED") || body.includes("Proc-Type:"))
        throw new ToolError("password_required", "This key is encrypted.", {
          fix: "Remove the passphrase first, on your own machine, for example with openssl pkey.",
        });
      if (label.includes("OPENSSH")) throw unsupported("The OpenSSH private key format");
      return fromDer(fromBase64(body));
    }
    return fromDer(fromBase64(text));
  } catch (error) {
    if (error instanceof ToolError) throw error;
    throw fail("This is not a key this tool can read.", "Paste a PEM block, a JWK, an SSH public key or DER as Base64.");
  }
}

/** Ed25519 and some EC private keys leave out the public half, which the browser can work out. */
export async function complete(key: Key): Promise<Key> {
  if (key.type === "rsa" || !key.d || key.x) return key;
  try {
    const algorithm = key.type === "ec" ? { name: "ECDSA", namedCurve: key.curve } : { name: "Ed25519" };
    const imported = await crypto.subtle.importKey("pkcs8", writeDer(key, "pkcs8"), algorithm, true, ["sign"]);
    const jwk = await crypto.subtle.exportKey("jwk", imported);
    return { ...key, x: fromBase64(jwk.x!), ...(key.type === "ec" ? { y: fromBase64(jwk.y!) } : {}) };
  } catch {
    throw new ToolError("browser_unsupported", "The public half could not be worked out here.", { fix: "Use a newer browser." });
  }
}

export const isPrivate = (key: Key) => (key.type === "rsa" ? key.values.length === 8 : !!key.d);
export function publicOnly(key: Key): Key {
  if (key.type === "rsa") return { type: "rsa", values: key.values.slice(0, 2) };
  return { ...key, d: undefined };
}
export function describe(key: Key) {
  const name =
    key.type === "rsa"
      ? `RSA ${key.values[0].length * 8 - Math.clz32(key.values[0][0]) + 24} bit`
      : key.type === "ec"
        ? `EC ${key.curve}`
        : "Ed25519";
  return `${name} ${isPrivate(key) ? "private" : "public"} key`;
}

const ecPoint = (key: Key & { type: "ec" }) => join([4], pad(key.x!, CURVES[key.curve].size), pad(key.y!, CURVES[key.curve].size));
const rsaNumbers = (values: Uint8Array[]) =>
  values.length === 2 ? sequence(...values.map(integer)) : sequence(integer(new Uint8Array([0])), ...values.map(integer));

/** "pkcs8" is PKCS#8 for a private key and SubjectPublicKeyInfo for a public one. "legacy" is PKCS#1 or SEC1. */
export function writeDer(key: Key, shape: "pkcs8" | "legacy"): Uint8Array<ArrayBuffer> {
  const secret = isPrivate(key);
  const version = integer(new Uint8Array([0]));
  if (key.type === "rsa") {
    if (shape === "legacy") return rsaNumbers(key.values);
    const algorithm = sequence(oid(RSA), write(0x05));
    return secret ? sequence(version, algorithm, octets(rsaNumbers(key.values))) : sequence(algorithm, bits(rsaNumbers(key.values)));
  }
  if (key.type === "ec") {
    const curve = oid(CURVES[key.curve].oid);
    const algorithm = sequence(oid(EC), curve);
    if (!secret) {
      if (shape === "legacy") throw fail("A public EC key has only one PEM form.", "Choose PEM instead.");
      return sequence(algorithm, bits(ecPoint(key)));
    }
    const sec = (withCurve: boolean) =>
      sequence(
        integer(new Uint8Array([1])),
        octets(pad(key.d!, CURVES[key.curve].size)),
        ...(withCurve ? [write(0xa0, curve)] : []),
        ...(key.x ? [write(0xa1, bits(ecPoint(key)))] : []),
      );
    return shape === "legacy" ? sec(true) : sequence(version, algorithm, octets(sec(false)));
  }
  if (shape === "legacy") throw fail("Ed25519 has no older PEM form.", "Choose PEM instead.");
  const algorithm = sequence(oid(ED));
  return secret ? sequence(version, algorithm, octets(octets(key.d!))) : sequence(algorithm, bits(key.x!));
}

export function writePem(key: Key, shape: "pkcs8" | "legacy") {
  const kind = isPrivate(key) ? "PRIVATE KEY" : "PUBLIC KEY";
  const label = shape === "legacy" ? `${key.type === "rsa" ? "RSA" : "EC"} ${kind}` : kind;
  const lines = toBase64(writeDer(key, shape)).match(/.{1,64}/g)!;
  return `-----BEGIN ${label}-----\n${lines.join("\n")}\n-----END ${label}-----`;
}

export function writeJwk(key: Key) {
  if (key.type === "rsa") return { kty: "RSA", ...Object.fromEntries(key.values.map((value, i) => [RSA_FIELDS[i], toUrl(value)])) };
  if (key.type === "ec") {
    const { size } = CURVES[key.curve];
    return {
      kty: "EC",
      crv: key.curve,
      x: toUrl(pad(key.x!, size)),
      y: toUrl(pad(key.y!, size)),
      ...(key.d ? { d: toUrl(pad(key.d, size)) } : {}),
    };
  }
  return { kty: "OKP", crv: "Ed25519", x: toUrl(key.x!), ...(key.d ? { d: toUrl(key.d) } : {}) };
}

export function writeSsh(key: Key, comment: string) {
  const text = (value: string) => new TextEncoder().encode(value);
  const mpint = (value: Uint8Array) => integer(value);
  // The body of a DER integer is exactly an SSH "mpint".
  const number = (value: Uint8Array) => read(mpint(value))[0].body;
  const kind = key.type === "rsa" ? "ssh-rsa" : key.type === "ec" ? `ecdsa-sha2-${CURVES[key.curve].ssh}` : "ssh-ed25519";
  const fields =
    key.type === "rsa" ? [number(key.values[1]), number(key.values[0])] : key.type === "ec" ? [text(CURVES[key.curve].ssh), ecPoint(key)] : [key.x!];
  const blob = join(
    ...[text(kind), ...fields].flatMap((field) => [[0, (field.length >> 16) & 255, (field.length >> 8) & 255, field.length & 255], field]),
  );
  return [kind, toBase64(blob), comment.replace(/\s+/g, " ").trim()].filter(Boolean).join(" ");
}
export { toBase64 };
