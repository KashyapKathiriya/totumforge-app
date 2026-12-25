/** HOTP (RFC 4226) and TOTP (RFC 6238). */
import { ToolError } from "../../core/contract";

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export function base32(text: string): Uint8Array<ArrayBuffer> {
  const clean = text.replace(/[\s-]/g, "").replace(/=+$/, "").toUpperCase();
  const bad = () =>
    new ToolError("invalid_input", "The secret is not Base32.", {
      fix: "Use the letters A to Z and the digits 2 to 7, or paste an otpauth:// link.",
    });
  if (!clean || [1, 3, 6].includes(clean.length % 8)) throw bad();
  const out = new Uint8Array(Math.floor((clean.length * 5) / 8));
  let buffer = 0;
  let held = 0;
  let at = 0;
  for (const char of clean) {
    const n = ALPHABET.indexOf(char);
    if (n < 0) throw bad();
    buffer = ((buffer << 5) | n) & 0xfff;
    held += 5;
    if (held >= 8) out[at++] = (buffer >> (held -= 8)) & 0xff;
  }
  return out;
}

export async function hotp(secret: Uint8Array<ArrayBuffer>, counter: number, digits: number, hash: string): Promise<string> {
  const message = new Uint8Array(8);
  new DataView(message.buffer).setBigUint64(0, BigInt(counter));
  const key = await crypto.subtle.importKey("raw", secret, { name: "HMAC", hash }, false, ["sign"]);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, message));
  const at = mac[mac.length - 1] & 15;
  const number = new DataView(mac.buffer).getUint32(at) & 0x7fffffff;
  return String(number % 10 ** digits).padStart(digits, "0");
}
