/**
 * The server side of stored copies. It keeps sealed bytes it cannot read, and lets only the holder of the
 * room's first write key replace them. It imports nothing, so Node can run this file as it is.
 */
export interface CopyStore {
  read(name: string): Promise<Uint8Array | null>;
  write(name: string, data: Uint8Array): Promise<void>;
  remove(name: string): Promise<void>;
}
/** A function on Vercel takes at most 4.5 MB in one request. */
export const MAX_COPY = 4_000_000;
const OWNER_BYTES = 32;

export interface CopyRequest {
  method: string;
  room: string | null;
  writeKey: string | null;
  body: () => Promise<Uint8Array>;
}
export interface CopyResponse {
  status: number;
  data?: Uint8Array<ArrayBuffer>;
  /** This host has no store. Said with a header, because browsers log an error status. */
  off?: boolean;
}

export async function handleCopy({ method, room, writeKey, body }: CopyRequest, store: CopyStore | null): Promise<CopyResponse> {
  if (!store) return { status: 204, off: true };
  if (!room || !/^[0-9a-f]{32}$/.test(room)) return { status: 400 };
  const name = `collab/${room}`;
  const saved = await store.read(name);
  if (method === "GET") return saved ? { status: 200, data: new Uint8Array(saved.subarray(OWNER_BYTES)) } : { status: 204 };
  if (!writeKey || !/^[0-9a-f]{64}$/.test(writeKey)) return { status: 403 };
  const owner = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(writeKey)));
  if (saved && !owner.every((byte, i) => saved[i] === byte)) return { status: 403 };
  if (method === "DELETE") {
    if (saved) await store.remove(name);
    return { status: 204 };
  }
  if (method !== "PUT") return { status: 405 };
  const data = await body();
  if (data.length > MAX_COPY) return { status: 413 };
  const next = new Uint8Array(OWNER_BYTES + data.length);
  next.set(owner);
  next.set(data, OWNER_BYTES);
  await store.write(name, next);
  return { status: 204 };
}
