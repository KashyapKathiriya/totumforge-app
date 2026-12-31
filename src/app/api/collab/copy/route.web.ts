import { del, get, put } from "@vercel/blob";
import { connection } from "next/server";
import { APP_ORIGIN, handleCopy, isAllowedOrigin, MAX_COPY, type CopyStore } from "@/bridge/collab-server";

/** A private Vercel Blob store, once one is connected to the project. Until then no copies are kept. */
const blobs: CopyStore = {
  read: async (name) => {
    const found = await get(name, { access: "private", useCache: false });
    return found?.stream ? new Uint8Array(await new Response(found.stream).arrayBuffer()) : null;
  },
  write: async (name, data) => {
    await put(name, Buffer.from(data), { access: "private", allowOverwrite: true, contentType: "application/octet-stream" });
  },
  remove: (name) => del(name),
};

// The apps are served from another address, so the browser asks before it lets them read or write here.
const APP_ACCESS = {
  "Access-Control-Allow-Origin": APP_ORIGIN,
  "Access-Control-Allow-Methods": "GET, PUT, DELETE",
  "Access-Control-Allow-Headers": "x-write-key",
  "Access-Control-Expose-Headers": "x-copies",
  Vary: "Origin",
};

export function OPTIONS() {
  return new Response(null, { status: 204, headers: APP_ACCESS });
}

async function handle(request: Request) {
  const response = await respond(request);
  if (request.headers.get("origin") === APP_ORIGIN) for (const [name, value] of Object.entries(APP_ACCESS)) response.headers.set(name, value);
  return response;
}

async function respond(request: Request) {
  await connection();
  const connected = process.env.BLOB_STORE_ID || process.env.BLOB_READ_WRITE_TOKEN;
  const store = connected && !process.env.COLLAB_DISABLED ? blobs : null;
  // Only this site's own pages and the apps may write. A read gives sealed bytes to whoever knows the room.
  const origin = request.headers.get("origin");
  if (request.method !== "GET" && !isAllowedOrigin(origin, request.headers.get("host"))) return new Response(null, { status: 403 });
  if (Number(request.headers.get("content-length")) > MAX_COPY) return new Response(null, { status: 413 });
  try {
    const { status, data, off } = await handleCopy(
      {
        method: request.method,
        room: new URL(request.url).searchParams.get("room"),
        writeKey: request.headers.get("x-write-key"),
        body: async () => new Uint8Array(await request.arrayBuffer()),
      },
      store,
    );
    const headers = { "Cache-Control": "no-store", "Content-Type": "application/octet-stream", ...(off && { "x-copies": "off" }) };
    return new Response(data ?? null, { status, headers });
  } catch (error) {
    console.error("collab copy:", error instanceof Error ? error.message : error);
    return new Response(null, { status: 503 });
  }
}

export { handle as DELETE, handle as GET, handle as PUT };
