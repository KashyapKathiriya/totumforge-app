/** Splits large messages, because relays and hosts limit the size of one frame. */
export const CHUNK = 120_000;
/** The most one message may be, so a stranger in the room cannot make a tab run out of memory. */
export const MAX_MESSAGE = 24_000_000;
const HEADER = 8;

export function split(message: Uint8Array): Uint8Array[] {
  const count = Math.max(1, Math.ceil(message.length / CHUNK));
  const id = crypto.getRandomValues(new Uint32Array(1))[0];
  return Array.from({ length: count }, (_, index) => {
    const body = message.subarray(index * CHUNK, (index + 1) * CHUNK);
    const frame = new Uint8Array(HEADER + body.length);
    const view = new DataView(frame.buffer);
    view.setUint32(0, id);
    view.setUint16(4, index);
    view.setUint16(6, count);
    frame.set(body, HEADER);
    return frame;
  });
}

/** Returns a function that takes frames and gives back each message once all of it has arrived. */
export function joiner() {
  const partial = new Map<number, { parts: Uint8Array[]; got: number; at: number }>();
  return (frame: Uint8Array): Uint8Array | null => {
    if (frame.length < HEADER) return null;
    const view = new DataView(frame.buffer, frame.byteOffset, frame.byteLength);
    const [id, index, count] = [view.getUint32(0), view.getUint16(4), view.getUint16(6)];
    if (index >= count || count * CHUNK > MAX_MESSAGE) return null;
    if (count === 1) return frame.subarray(HEADER);
    for (const [other, message] of partial) if (Date.now() - message.at > 30_000) partial.delete(other);
    let message = partial.get(id);
    if (!message) {
      if (partial.size >= 8) return null;
      partial.set(id, (message = { parts: new Array(count), got: 0, at: Date.now() }));
    }
    if (message.parts.length !== count || message.parts[index]) return null;
    message.parts[index] = frame.slice(HEADER);
    if (++message.got < count) return null;
    partial.delete(id);
    const all = new Uint8Array(message.parts.reduce((n, p) => n + p.length, 0));
    let at = 0;
    for (const part of message.parts) {
      all.set(part, at);
      at += part.length;
    }
    return all;
  };
}
