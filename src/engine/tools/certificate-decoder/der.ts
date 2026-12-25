/** A reader for DER, the encoding of certificates. It accepts only the strict form and checks every length. */
import { ToolError } from "../../core/contract";

export interface Node {
  /** 0 universal, 1 application, 2 context, 3 private. */
  kind: number;
  tag: number;
  /** Set for sequences, sets and other containers. */
  children: Node[] | null;
  content: Uint8Array<ArrayBuffer>;
  /** With its tag and length, which fingerprints and signatures need. */
  raw: Uint8Array<ArrayBuffer>;
}

export const damaged = (detail: string) =>
  new ToolError("invalid_input", "This does not decode as a certificate or request.", {
    fix: "Paste the whole block from -----BEGIN to -----END, or open the .pem, .crt, .der or .csr file.",
    details: detail,
  });

const MAX_DEPTH = 32;
const MAX_NODES = 20_000;

export function readDer(bytes: Uint8Array<ArrayBuffer>): Node {
  let count = 0;
  const read = (at: number, end: number, depth: number): [Node, number] => {
    if (depth > MAX_DEPTH || ++count > MAX_NODES) throw damaged("Nested too deeply or too many parts.");
    let p = at;
    const byte = () => {
      if (p >= end) throw damaged("Cut short.");
      return bytes[p++];
    };
    const first = byte();
    let tag = first & 0x1f;
    if (tag === 0x1f) {
      tag = 0;
      let next: number;
      do {
        next = byte();
        tag = tag * 128 + (next & 0x7f);
        if (tag > 0xffffff) throw damaged("Tag too large.");
      } while (next & 0x80);
      if (tag < 0x1f) throw damaged("Long tag for a small number.");
    }
    let length = byte();
    if (length === 0x80) throw damaged("Indefinite lengths are not DER.");
    if (length & 0x80) {
      const bytesOfLength = length & 0x7f;
      if (bytesOfLength > 4) throw damaged("Length too large.");
      length = 0;
      for (let i = 0; i < bytesOfLength; i++) {
        const next = byte();
        if (i === 0 && next === 0) throw damaged("Length with a leading zero.");
        length = length * 256 + next;
      }
      if (length < 128) throw damaged("Long form for a short length.");
    }
    const stop = p + length;
    if (stop > end) throw damaged("A length points past the end.");
    let children: Node[] | null = null;
    if (first & 0x20) {
      children = [];
      for (let q = p; q < stop;) {
        const [child, next] = read(q, stop, depth + 1);
        children.push(child);
        q = next;
      }
    }
    return [{ kind: first >> 6, tag, children, content: bytes.subarray(p, stop), raw: bytes.subarray(at, stop) }, stop];
  };
  const [node, end] = read(0, bytes.length, 0);
  if (end !== bytes.length) throw damaged("Extra bytes after the end.");
  return node;
}

/* Typed access. Each one checks that the node is what the structure says it is. */

export function parts(node: Node | undefined, tag = 16, kind = 0): Node[] {
  if (!node?.children || node.kind !== kind || node.tag !== tag) throw damaged(`Expected a container with tag ${tag}.`);
  return node.children;
}
export function value(node: Node | undefined, tag: number): Uint8Array<ArrayBuffer> {
  if (!node || node.children || node.kind !== 0 || node.tag !== tag) throw damaged(`Expected a value with tag ${tag}.`);
  return node.content;
}

export function oid(node: Node | undefined): string {
  const bytes = value(node, 6);
  const numbers: number[] = [];
  let n = 0;
  for (const [i, byte] of bytes.entries()) {
    n = n * 128 + (byte & 0x7f);
    if (n > Number.MAX_SAFE_INTEGER / 128 || (byte & 0x80 && i === bytes.length - 1)) throw damaged("Bad object identifier.");
    if (byte & 0x80) continue;
    if (!numbers.length) {
      const top = Math.min(2, Math.floor(n / 40));
      numbers.push(top, n - top * 40);
    } else numbers.push(n);
    n = 0;
  }
  if (!numbers.length) throw damaged("Empty object identifier.");
  return numbers.join(".");
}

export const hex = (bytes: Uint8Array, between = "") => [...bytes].map((b) => b.toString(16).padStart(2, "0")).join(between);

/** The bytes of a bit string, and how many bits at the end are not used. */
export function bits(node: Node | undefined): { data: Uint8Array<ArrayBuffer>; unused: number } {
  const content = value(node, 3);
  if (!content.length || content[0] > 7) throw damaged("Bad bit string.");
  return { data: content.subarray(1), unused: content[0] };
}

export function text(node: Node): string {
  const bytes = node.content;
  if (node.tag === 30) {
    if (bytes.length % 2) throw damaged("Bad two-byte string.");
    return new TextDecoder("utf-16be").decode(bytes);
  }
  if (node.tag === 12) return new TextDecoder().decode(bytes);
  if ([18, 19, 20, 22, 26].includes(node.tag)) return [...bytes].map((b) => String.fromCharCode(b)).join("");
  return `#${hex(node.raw)}`;
}

/** UTCTime and GeneralizedTime, which DER writes in UTC with seconds. */
export function time(node: Node | undefined): Date {
  const written = node && (node.tag === 23 || node.tag === 24) ? new TextDecoder().decode(value(node, node.tag)) : "";
  const found = (node?.tag === 23 ? /^(\d\d)(\d\d)(\d\d)(\d\d)(\d\d)(\d\d)Z$/ : /^(\d{4})(\d\d)(\d\d)(\d\d)(\d\d)(\d\d)(?:\.\d+)?Z$/).exec(written);
  if (!found) throw damaged("Bad date.");
  let [year] = found.slice(1).map(Number);
  const [, month, day, hour, minute, second] = found.slice(1).map(Number);
  if (node!.tag === 23) year += year < 50 ? 2000 : 1900;
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  date.setUTCHours(hour, minute, second);
  return date;
}
