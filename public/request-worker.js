/*
 * The API client's door to other sites. The page itself cannot reach them: its security policy refuses
 * every outside address, and this file has a looser policy of its own (see next.config.ts). It sends what
 * the person wrote, to the address they wrote, only when they press Send or Connect.
 */
const MOST_BYTES = 5 * 1024 * 1024;
const post = (type, value) => self.postMessage({ type, value });

async function send(wire) {
  const started = performance.now();
  const response = await fetch(wire.url, {
    method: wire.method,
    headers: wire.headers,
    body: wire.body,
    credentials: "omit",
    referrerPolicy: "no-referrer",
    cache: "no-store",
  });
  const chunks = [];
  let size = 0;
  let cut = false;
  if (response.body) {
    const reader = response.body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > MOST_BYTES) {
        cut = true;
        await reader.cancel();
        break;
      }
      chunks.push(value);
    }
  }
  const bytes = new Uint8Array(chunks.reduce((sum, chunk) => sum + chunk.length, 0));
  let at = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, at);
    at += chunk.length;
  }
  post("response", {
    status: response.status,
    statusText: response.statusText,
    headers: [...response.headers],
    url: response.url,
    redirected: response.redirected,
    ms: Math.round(performance.now() - started),
    size,
    cut,
    binary: bytes.subarray(0, 4096).includes(0),
    bytes,
  });
}

let socket = null;
function connect(url) {
  socket = new WebSocket(url);
  socket.onopen = () => post("open");
  socket.onmessage = ({ data }) => post("message", typeof data === "string" ? data.slice(0, 100_000) : `(${data.size} bytes of binary data)`);
  socket.onerror = () => post("socket-error");
  socket.onclose = ({ code, reason }) => post("closed", { code, reason });
}

self.onmessage = ({ data }) => {
  try {
    if (data.type === "send") send(data.wire).catch((error) => post("failed", String(error.message ?? error)));
    else if (data.type === "connect") connect(data.url);
    else if (data.type === "say") socket?.send(data.text);
    else if (data.type === "close") socket?.close(1000);
  } catch (error) {
    post("failed", String(error.message ?? error));
  }
};
