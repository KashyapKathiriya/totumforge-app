/**
 * What a link holds, and what is derived from it.
 *   view link: read secret (32 bytes) + public key (64)
 *   edit link: read secret (32) + public key (64) + private key (32)
 * The read secret gives the room name and the AES key. Only the private key can sign changes,
 * and every participant drops changes without a valid signature, because the relay cannot check.
 */
import type { Role } from "./contract";

export interface Keys {
  role: Role;
  room: string;
  seal: CryptoKey;
  verify: CryptoKey;
  sign?: CryptoKey;
  /** Lets an editor replace the stored copy. A view link cannot work it out. */
  write?: string;
}

const ALGORITHM = { name: "ECDSA", namedCurve: "P-256" } as const;
const SIGNING = { name: "ECDSA", hash: "SHA-256" } as const;
export const SIGNATURE_BYTES = 64;
type Bytes = Uint8Array<ArrayBuffer>;

export const toBase64Url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");
export function fromBase64Url(text: string): Bytes {
  const raw = atob(text.replaceAll("-", "+").replaceAll("_", "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

const concat = (...parts: Uint8Array[]): Bytes => {
  const all = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const part of parts) {
    all.set(part, at);
    at += part.length;
  }
  return all;
};

/** A new pair of link secrets for one shared document. */
export async function newSecrets(): Promise<{ edit: string; view: string }> {
  const pair = await crypto.subtle.generateKey(ALGORITHM, true, ["sign", "verify"]);
  const jwk = await crypto.subtle.exportKey("jwk", pair.privateKey);
  const view = concat(crypto.getRandomValues(new Uint8Array(32)), fromBase64Url(jwk.x!), fromBase64Url(jwk.y!));
  return { view: toBase64Url(view), edit: toBase64Url(concat(view, fromBase64Url(jwk.d!))) };
}

/** The view secret inside an edit secret. */
export const viewSecret = (secret: string) => toBase64Url(fromBase64Url(secret).slice(0, 96));

export async function readSecret(secret: string): Promise<Keys> {
  let bytes: Bytes;
  try {
    bytes = fromBase64Url(secret);
  } catch {
    bytes = new Uint8Array();
  }
  if (bytes.length !== 96 && bytes.length !== 128) throw new Error("This link is incomplete. Copy the whole link and try again.");
  const read = bytes.slice(0, 32);
  const point = { kty: "EC", crv: "P-256", x: toBase64Url(bytes.slice(32, 64)), y: toBase64Url(bytes.slice(64, 96)) };
  const base = await crypto.subtle.importKey("raw", read, "HKDF", false, ["deriveBits", "deriveKey"]);
  const hkdf = (info: string) => ({ name: "HKDF", hash: "SHA-256", salt: new Uint8Array(), info: new TextEncoder().encode(info) });
  const room = [...new Uint8Array(await crypto.subtle.deriveBits(hkdf("totumforge room"), base, 128))]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  const seal = await crypto.subtle.deriveKey(hkdf("totumforge seal"), base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
  const verify = await crypto.subtle.importKey("jwk", point, ALGORITHM, false, ["verify"]);
  if (bytes.length === 96) return { role: "view", room, seal, verify };
  const sign = await crypto.subtle.importKey("jwk", { ...point, d: toBase64Url(bytes.slice(96)) }, ALGORITHM, false, ["sign"]);
  const owner = await crypto.subtle.importKey("raw", bytes.slice(96), "HKDF", false, ["deriveBits"]);
  const write = [...new Uint8Array(await crypto.subtle.deriveBits(hkdf("totumforge write"), owner, 256))]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  return { role: "edit", room, seal, verify, sign, write };
}

const bound = (room: string) => new TextEncoder().encode(room);

export async function seal(keys: Keys, plain: Uint8Array): Promise<Bytes> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const sealed = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: bound(keys.room) }, keys.seal, concat(plain));
  return concat(iv, new Uint8Array(sealed));
}
/** Null when the frame was not made for this room with this key, or was changed on the way. */
export async function unseal(keys: Keys, frame: Uint8Array): Promise<Bytes | null> {
  try {
    const iv = concat(frame.subarray(0, 12));
    const data = concat(frame.subarray(12));
    return new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv, additionalData: bound(keys.room) }, keys.seal, data));
  } catch {
    return null;
  }
}

export async function sign(keys: Keys, type: number, payload: Uint8Array): Promise<Bytes> {
  const signature = await crypto.subtle.sign(SIGNING, keys.sign!, concat(bound(keys.room), Uint8Array.of(type), payload));
  return concat(new Uint8Array(signature), payload);
}
/** The payload, or null when the signature is not from someone who may edit. */
export async function verify(keys: Keys, type: number, signed: Uint8Array): Promise<Bytes | null> {
  if (signed.length < SIGNATURE_BYTES) return null;
  const payload = concat(signed.subarray(SIGNATURE_BYTES));
  const good = await crypto.subtle.verify(
    SIGNING,
    keys.verify,
    concat(signed.subarray(0, SIGNATURE_BYTES)),
    concat(bound(keys.room), Uint8Array.of(type), payload),
  );
  return good ? payload : null;
}
