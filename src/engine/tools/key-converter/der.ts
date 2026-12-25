/** Just enough DER to read and write keys. */
export interface Node {
  tag: number;
  body: Uint8Array;
}

export function read(bytes: Uint8Array): Node[] {
  const nodes: Node[] = [];
  let at = 0;
  while (at < bytes.length) {
    const tag = bytes[at++];
    let length = bytes[at++];
    if (length === undefined || length === 0x80) throw new Error("Bad length");
    if (length > 0x80) {
      const size = length & 0x7f;
      if (size > 3) throw new Error("Too long");
      length = 0;
      for (let i = 0; i < size; i++) length = length * 256 + bytes[at++];
    }
    if (at + length > bytes.length) throw new Error("Cut off");
    nodes.push({ tag, body: bytes.subarray(at, at + length) });
    at += length;
  }
  return nodes;
}

export function join(...parts: (Uint8Array | number[])[]): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let at = 0;
  for (const part of parts) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}

export function write(tag: number, ...parts: (Uint8Array | number[])[]) {
  const body = join(...parts);
  const size: number[] = [];
  for (let n = body.length; n > 0; n = Math.floor(n / 256)) size.unshift(n % 256);
  return join([tag], body.length < 128 ? [body.length] : [0x80 | size.length, ...size], body);
}

/** Drops leading zeros. */
export function trim(bytes: Uint8Array) {
  let at = 0;
  while (at < bytes.length - 1 && !bytes[at]) at++;
  return bytes.subarray(at);
}
/** A whole number that is not negative. */
export const integer = (bytes: Uint8Array) => {
  const value = trim(bytes);
  return write(0x02, value[0] & 0x80 ? [0] : [], value);
};
export const sequence = (...parts: Uint8Array[]) => write(0x30, ...parts);
export const octets = (bytes: Uint8Array) => write(0x04, bytes);
export const bits = (bytes: Uint8Array) => write(0x03, [0], bytes);

export function oid(dotted: string) {
  const [a, b, ...rest] = dotted.split(".").map(Number);
  const out = [a * 40 + b];
  for (let n of rest) {
    const group = [n % 128];
    while ((n = Math.floor(n / 128))) group.unshift((n % 128) | 128);
    out.push(...group);
  }
  return write(0x06, out);
}

export const same = (a: Uint8Array, b: Uint8Array) => a.length === b.length && a.every((v, i) => v === b[i]);
