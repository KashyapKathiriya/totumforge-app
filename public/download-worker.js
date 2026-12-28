/*
 * Fetches AI models after the user has agreed, and keeps them in this browser. It can do nothing else:
 * a worker follows the policy it is served with, and only this one may reach huggingface.co
 * (see next.config.ts). It only ever asks for files; nothing of the user's is sent.
 */
const post = (type, value) => self.postMessage({ type, value });

async function download({ cache: name, urls }) {
  const cache = await caches.open(name);
  let done = 0;
  for (const url of urls) {
    if (!url.startsWith("https://huggingface.co/")) throw new Error("Not a model address");
    const response = await fetch(url, { credentials: "omit", referrerPolicy: "no-referrer" });
    if (!response.ok) throw new Error(`${response.status} for ${url}`);
    const total = Number(response.headers.get("content-length")) || 0;
    const chunks = [];
    let received = 0;
    const reader = response.body.getReader();
    for (;;) {
      const { done: end, value } = await reader.read();
      if (end) break;
      chunks.push(value);
      received += value.length;
      if (total) post("progress", (done + received / total) / urls.length);
    }
    // Stored whole under the address asked for, so a broken download never looks finished.
    await cache.put(url, new Response(new Blob(chunks), { headers: { "Content-Type": "application/octet-stream" } }));
    done++;
  }
  post("done");
}

self.onmessage = ({ data }) => download(data).catch((error) => post("failed", String(error.message ?? error)));
