/**
 * The .totum backup file: a ZIP of one entry per item, optionally sealed with a passphrase.
 *
 * Sealed layout, numbers big-endian:
 *   bytes 0-5    "TFBK1" and a zero
 *   bytes 6-9    Argon2id memory in KiB
 *   bytes 10-13  passes
 *   byte  14     lanes
 *   bytes 15-30  salt
 *   bytes 31-38  nonce, first part
 *   bytes 39-    chunks of up to 4 MiB, each AES-256-GCM with its number as the rest of the nonce. The header
 *                and whether the chunk is the last one are authenticated, so a cut or reordered file fails.
 */
import { strFromU8, strToU8, unzipSync, zipSync, type Zippable } from "fflate";
import { COST, deriveKey, MOST_COST } from "../core/seal";

const MAGIC = "TFBK1\0";
const HEADER = 39;
export const CHUNK = 4 * 1024 ** 2;
const TAG = 16;
export const MOST_BACKUP = 500 * 1024 ** 2;

export interface Parts {
  /** Parsed JSON entries by name. */
  json: Record<string, unknown>;
  /** Raw entries by name. */
  bytes: Record<string, Uint8Array>;
}

export function pack({ json, bytes }: Parts): Uint8Array<ArrayBuffer> {
  const entries: Zippable = {};
  for (const [name, value] of Object.entries(json)) entries[`${name}.json`] = strToU8(JSON.stringify(value));
  for (const [name, value] of Object.entries(bytes)) entries[`${name}.bin`] = [value, { level: 0 }];
  return zipSync(entries) as Uint8Array<ArrayBuffer>;
}

export function unpack(data: Uint8Array): Parts {
  let total = 0;
  const found = unzipSync(data, {
    // Refused before anything is unpacked, so a bomb costs nothing.
    filter: (file) => {
      total += file.originalSize;
      if (total > MOST_BACKUP) throw new Error("This backup unpacks to more than 500 MB.");
      return true;
    },
  });
  const parts: Parts = { json: {}, bytes: {} };
  for (const [name, value] of Object.entries(found)) {
    if (name.endsWith(".json")) parts.json[name.slice(0, -5)] = JSON.parse(strFromU8(value));
    else if (name.endsWith(".bin")) parts.bytes[name.slice(0, -4)] = value;
  }
  return parts;
}

const text = (bytes: Uint8Array, from: number, to: number) => String.fromCharCode(...bytes.subarray(from, to));
export const isSealed = (bytes: Uint8Array) => text(bytes, 0, 6) === MAGIC;
export const isZip = (bytes: Uint8Array) => bytes[0] === 0x50 && bytes[1] === 0x4b;

const nonce = (header: Uint8Array, index: number) => {
  const iv = new Uint8Array(12);
  iv.set(header.subarray(31, 39));
  new DataView(iv.buffer).setUint32(8, index);
  return iv;
};
const authed = (header: Uint8Array, last: boolean) => {
  const out = new Uint8Array(HEADER + 1);
  out.set(header);
  out[HEADER] = last ? 1 : 0;
  return out;
};

/** A passphrase turned into a key that cannot be read back out, so that it can be kept for automatic backups. */
export interface Lock {
  salt: Uint8Array<ArrayBuffer>;
  key: CryptoKey;
}

export async function lockFor(passphrase: string): Promise<Lock> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return { salt, key: await deriveKey(passphrase, salt, COST, "encrypt") };
}

export async function sealBackup(data: Uint8Array<ArrayBuffer>, secret: string | Lock, chunk = CHUNK): Promise<Blob> {
  const { salt, key } = typeof secret === "string" ? await lockFor(secret) : secret;
  const header = new Uint8Array(HEADER);
  header.set(strToU8(MAGIC));
  const view = new DataView(header.buffer);
  view.setUint32(6, COST.memory);
  view.setUint32(10, COST.passes);
  view.setUint8(14, COST.lanes);
  header.set(salt, 15);
  // New for every file, so that one key never meets the same nonce twice.
  crypto.getRandomValues(header.subarray(31));
  const out: BlobPart[] = [header];
  for (let at = 0, index = 0; at < data.length || !index; at += chunk, index++) {
    const last = at + chunk >= data.length;
    out.push(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce(header, index), additionalData: authed(header, last) }, key, data.subarray(at, at + chunk)));
  }
  return new Blob(out);
}

export async function openBackup(data: Uint8Array<ArrayBuffer>, passphrase: string, chunk = CHUNK): Promise<Uint8Array<ArrayBuffer>> {
  const damaged = () => new Error("This backup is damaged.");
  if (!isSealed(data) || data.length < HEADER + TAG) throw damaged();
  const header = data.slice(0, HEADER);
  const view = new DataView(header.buffer);
  const cost = { memory: view.getUint32(6), passes: view.getUint32(10), lanes: view.getUint8(14) };
  if (cost.memory > MOST_COST.memory || cost.passes > MOST_COST.passes || cost.lanes > MOST_COST.lanes || !cost.passes || !cost.lanes || cost.memory < 8 * cost.lanes) throw damaged();
  const key = await deriveKey(passphrase, header.slice(15, 31), cost, "decrypt");
  const out: Uint8Array[] = [];
  let length = 0;
  for (let at = HEADER, index = 0; at < data.length; at += chunk + TAG, index++) {
    const last = at + chunk + TAG >= data.length;
    let plain: ArrayBuffer;
    try {
      plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: nonce(header, index), additionalData: authed(header, last) }, key, data.subarray(at, at + chunk + TAG));
    } catch {
      throw new Error(index ? "This backup is damaged or was cut short." : "That passphrase does not open this backup, or the file is damaged.");
    }
    out.push(new Uint8Array(plain));
    length += plain.byteLength;
  }
  const whole = new Uint8Array(length);
  out.reduce((at, part) => (whole.set(part, at), at + part.length), 0);
  return whole;
}

/** Points every mention of an old file ID at its new one, for files restored as copies. */
export function remapRefs(value: unknown, ids: Map<string, string>): unknown {
  if (typeof value === "string") return ids.get(value) ?? value;
  if (Array.isArray(value)) return value.map((item) => remapRefs(item, ids));
  if (value && typeof value === "object" && !ArrayBuffer.isView(value))
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [ids.get(key) ?? key, remapRefs(item, ids)]));
  return value;
}
