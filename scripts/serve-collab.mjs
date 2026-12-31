// The built site with its own relay, for running and testing sharing away from Vercel: node scripts/serve-collab.mjs -p 3100
import { createServer } from "node:http";
import next from "next";
import { WebSocketServer } from "ws";
import { handleCopy } from "../src/engine/collab/relay/copies.ts";
import { createHub, isRoom, LIMITS } from "../src/engine/collab/relay/hub.ts";
import { isAllowedOrigin } from "../src/engine/collab/relay/origin.ts";

const dev = process.argv.includes("--dev");
const port = Number(process.argv[process.argv.indexOf("-p") + 1]) || 3000;
const app = next({ dev, port });
await app.prepare();
const handle = app.getRequestHandler();
const upgrade = app.getUpgradeHandler();
const hub = createHub();
const sockets = new WebSocketServer({ noServer: true, maxPayload: LIMITS.frameBytes });

// Stored copies live in memory here, in place of the host's store.
const saved = new Map();
const store = {
  read: async (name) => saved.get(name) ?? null,
  write: async (name, data) => void saved.set(name, data),
  remove: async (name) => void saved.delete(name),
};
async function copy(request, response) {
  const url = new URL(request.url, "http://localhost");
  const parts = [];
  for await (const part of request) parts.push(part);
  const { status, data } = await handleCopy(
    { method: request.method, room: url.searchParams.get("room"), writeKey: request.headers["x-write-key"] ?? null, body: async () => Buffer.concat(parts) },
    store,
  );
  response.writeHead(status, { "Cache-Control": "no-store" }).end(data);
}

const server = createServer((request, response) => (request.url.startsWith("/api/collab/copy?") ? copy(request, response) : handle(request, response)));
function relay(request, socket, head) {
  const room = new URL(request.url, "http://localhost").searchParams.get("room");
  const origin = request.headers.origin;
  if (!isAllowedOrigin(origin, request.headers.host) || !isRoom(room)) return socket.destroy();
  sockets.handleUpgrade(request, socket, head, (ws) => {
    const member = hub.accept(room, { send: (data) => ws.readyState === ws.OPEN && ws.send(data), close: (code, reason) => ws.close(code, reason) });
    if (!member) return;
    ws.on("message", (data, binary) => binary && member.message(data));
    ws.on("close", () => member.closed());
  });
}
// Next adds its own "upgrade" listener, which would end the relay's connections, so those are taken before it sees them.
const emit = server.emit.bind(server);
server.emit = (event, ...args) => {
  if (event !== "upgrade") return emit(event, ...args);
  if (args[0].url.startsWith("/api/collab?")) relay(...args);
  else void upgrade(...args);
  return true;
};
server.listen(port, () => console.log(`http://localhost:${port}`));
