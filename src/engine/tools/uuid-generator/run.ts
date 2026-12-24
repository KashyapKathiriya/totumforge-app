import type { RunTool } from "../../core/contract";
import { count, textOutput } from "../../core/text";

const CROCKFORD = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

/** 48 bits of time, then random bits. Each id is larger than the one before it, even within a millisecond. */
function* timeOrdered(): Generator<Uint8Array> {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  let time = Date.now();
  for (let i = 5; i >= 0; i--) {
    bytes[i] = time % 256;
    time = Math.floor(time / 256);
  }
  // Leaves room to count up without reaching the time, or the bits that hold the UUID version and variant.
  bytes[6] &= 0x07;
  bytes[8] &= 0x1f;
  for (;;) {
    yield bytes.slice();
    let carry = crypto.getRandomValues(new Uint8Array(1))[0] + 1;
    for (let i = 15; i > 5 && carry; i--) {
      carry += bytes[i];
      bytes[i] = carry & 255;
      carry >>= 8;
    }
  }
}

function uuid(bytes: Uint8Array, version: 4 | 7): string {
  const b = bytes.slice();
  b[6] = (b[6] & 0x0f) | (version << 4);
  b[8] = (b[8] & 0x3f) | 0x80;
  const hex = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join("-");
}

function ulid(bytes: Uint8Array): string {
  let value = 0n;
  for (const byte of bytes) value = (value << 8n) | BigInt(byte);
  let text = "";
  for (let i = 0; i < 26; i++) {
    text = CROCKFORD[Number(value & 31n)] + text;
    value >>= 5n;
  }
  return text;
}

export const run: RunTool = (_, options) => {
  const total = Number(options.count);
  const ids: string[] = [];
  if (options.version === "4") {
    while (ids.length < total) ids.push(uuid(crypto.getRandomValues(new Uint8Array(16)), 4));
  } else {
    const write = options.version === "ulid" ? ulid : (bytes: Uint8Array) => uuid(bytes, 7);
    for (const bytes of timeOrdered()) {
      ids.push(write(bytes));
      if (ids.length === total) break;
    }
  }

  if (options.version === "ulid") return textOutput(ids.join("\n"), [count(total, "ID")]);
  const written = ids.map((id) => {
    const cased = options.upper ? id.toUpperCase() : id;
    if (options.format === "compact") return cased.replace(/-/g, "");
    if (options.format === "braces") return `{${cased}}`;
    return options.format === "urn" ? `urn:uuid:${cased}` : cased;
  });
  return textOutput(written.join("\n"), [count(total, "ID")]);
};
