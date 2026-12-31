/**
 * The TotumForge encrypted file, version 1. All numbers are big-endian.
 *
 *   bytes  0-5   "TFENC1"
 *   byte   6     1 = Argon2id (version 0x13)
 *   bytes  7-10  memory in KiB
 *   bytes 11-14  passes
 *   byte  15     lanes
 *   bytes 16-31  salt
 *   bytes 32-43  AES-GCM nonce
 *   bytes 44-    AES-256-GCM of: name length (2 bytes), name in UTF-8, file bytes. The 16-byte tag is at the end.
 *
 * The key is Argon2id(passphrase in UTF-8 after NFC, salt) with 32 bytes of output.
 * Bytes 0-43 are the additional data, so a changed header fails like a changed body.
 */
import { argon2id } from "hash-wasm";
import { ToolError } from "./contract";

const MAGIC = "TFENC1";
const HEADER = 44;
/** 64 MiB and three passes, the second choice of RFC 9106. */
export const COST = { memory: 65536, passes: 3, lanes: 1 };
/** A file from elsewhere must not be able to ask for all the memory. */
export const MOST_COST = { memory: 262144, passes: 10, lanes: 4 };

export async function deriveKey(passphrase: string, salt: Uint8Array, cost: typeof COST, use: "encrypt" | "decrypt") {
  const raw = await argon2id({
    password: new TextEncoder().encode(passphrase.normalize("NFC")),
    salt,
    memorySize: cost.memory,
    iterations: cost.passes,
    parallelism: cost.lanes,
    hashLength: 32,
    outputType: "binary",
  });
  return crypto.subtle.importKey("raw", raw as Uint8Array<ArrayBuffer>, "AES-GCM", false, [use]);
}

export async function seal(data: Uint8Array, name: string, passphrase: string): Promise<Uint8Array<ArrayBuffer>> {
  const header = new Uint8Array(HEADER);
  header.set(new TextEncoder().encode(MAGIC));
  const view = new DataView(header.buffer);
  view.setUint8(6, 1);
  view.setUint32(7, COST.memory);
  view.setUint32(11, COST.passes);
  view.setUint8(15, COST.lanes);
  crypto.getRandomValues(header.subarray(16));
  const nameBytes = new TextEncoder().encode(name).slice(0, 65535);
  const plain = new Uint8Array(2 + nameBytes.length + data.length);
  new DataView(plain.buffer).setUint16(0, nameBytes.length);
  plain.set(nameBytes, 2);
  plain.set(data, 2 + nameBytes.length);
  const key = await deriveKey(passphrase, header.slice(16, 32), COST, "encrypt");
  const sealed = await crypto.subtle.encrypt({ name: "AES-GCM", iv: header.slice(32), additionalData: header }, key, plain);
  const out = new Uint8Array(HEADER + sealed.byteLength);
  out.set(header);
  out.set(new Uint8Array(sealed), HEADER);
  return out;
}

export async function unseal(bytes: Uint8Array<ArrayBuffer>, passphrase: string) {
  const unknown = (message: string) =>
    new ToolError("unsupported_format", message, { fix: "Open the .tfenc file that this tool made, or paste its Base64 text." });
  if (bytes.length < HEADER + 18 || new TextDecoder().decode(bytes.subarray(0, 6)) !== MAGIC) throw unknown("This was not encrypted by this tool.");
  const view = new DataView(bytes.buffer, bytes.byteOffset);
  const cost = { memory: view.getUint32(7), passes: view.getUint32(11), lanes: view.getUint8(15) };
  if (
    bytes[6] !== 1 ||
    cost.memory > MOST_COST.memory ||
    cost.passes > MOST_COST.passes ||
    cost.lanes > MOST_COST.lanes ||
    !cost.passes ||
    !cost.lanes ||
    cost.memory < 8 * cost.lanes
  )
    throw unknown("The settings in this file are not ones this tool uses.");
  const header = bytes.slice(0, HEADER);
  const key = await deriveKey(passphrase, header.slice(16, 32), cost, "decrypt");
  let plain: Uint8Array<ArrayBuffer>;
  try {
    plain = new Uint8Array(
      await crypto.subtle.decrypt({ name: "AES-GCM", iv: header.slice(32), additionalData: header }, key, bytes.subarray(HEADER)),
    );
  } catch {
    throw new ToolError("password_required", "The passphrase is wrong, or the file was changed.", { fix: "Type the passphrase used to encrypt it." });
  }
  const length = new DataView(plain.buffer).getUint16(0);
  return { name: new TextDecoder().decode(plain.subarray(2, 2 + length)), data: plain.slice(2 + length) };
}
