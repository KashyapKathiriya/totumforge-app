/** A TAR in the POSIX "ustar" layout, with a pax record for names too long for its header. */
const BLOCK = 512;
const encoder = new TextEncoder();

function header(name: Uint8Array, size: number, type: string): Uint8Array {
  const out = new Uint8Array(BLOCK);
  const put = (text: string, at: number) => out.set(encoder.encode(text), at);
  const octal = (value: number, at: number, length: number) => put(value.toString(8).padStart(length - 1, "0"), at);
  out.set(name.subarray(0, 100));
  octal(0o644, 100, 8);
  octal(0, 108, 8);
  octal(0, 116, 8);
  octal(size, 124, 12);
  octal(0, 136, 12);
  put("        ", 148);
  put(type, 156);
  put("ustar", 257);
  put("00", 263);
  put(out.reduce((sum, byte) => sum + byte, 0).toString(8).padStart(6, "0") + "\0 ", 148);
  return out;
}

const padded = (bytes: Uint8Array) => {
  const out = new Uint8Array(Math.ceil(bytes.length / BLOCK) * BLOCK);
  out.set(bytes);
  return out;
};

/** "27 path=some/name\n", where the length counts its own digits. */
function paxPath(path: string): Uint8Array {
  const body = ` path=${path}\n`;
  const size = encoder.encode(body).length;
  let length = size;
  while (length !== size + String(length).length) length = size + String(length).length;
  return encoder.encode(`${length}${body}`);
}

export function writeTar(entries: { path: string; bytes: Uint8Array }[]): Uint8Array<ArrayBuffer> {
  const parts = entries.flatMap(({ path, bytes }) => {
    const name = encoder.encode(path);
    const record = name.length > 100 ? paxPath(path) : null;
    return [...(record ? [header(encoder.encode("pax"), record.length, "x"), padded(record)] : []), header(name, bytes.length, "0"), padded(bytes)];
  });
  parts.push(new Uint8Array(BLOCK * 2));
  const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let at = 0;
  for (const part of parts) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}
