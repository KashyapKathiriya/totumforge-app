// The built site with its own relay, for running and testing sharing away from Vercel: node scripts/serve-collab.mjs -p 3100
import { createServer } from "node:http";
import next from "next";
import { WebSocketServer } from "ws";
import { createHub, isRoom, LIMITS } from "../src/engine/collab/relay/hub.ts";

const dev = process.argv.includes("--dev");
const port = Number(process.argv[process.argv.indexOf("-p") + 1]) || 3000;
const app = next({ dev, port });
await app.prepare();
const handle = app.getRequestHandler();
const upgrade = app.getUpgradeHandler();
const hub = createHub();
const sockets = new WebSocketServer({ noServer: true, maxPayload: LIMITS.frameBytes });

const server = createServer((request, response) => handle(request, response));
function relay(request, socket, head) {
  const room = new URL(request.url, "http://localhost").searchParams.get("room");
  const origin = request.headers.origin;
  if (!origin || new URL(origin).host !== request.headers.host || !isRoom(room)) return socket.destroy();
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
