/*
 * The one part of the app that may contact another site. The page itself cannot: its security policy
 * refuses every outside address, and this file has a looser policy of its own (see next.config.ts).
 * It sends one request to the model address that the user set up, and hands back the answer.
 */
const post = (type, value) => self.postMessage({ type, value });

/** One line of a streamed answer. */
function readEvent(line) {
  if (!line.startsWith("data:")) return;
  const data = line.slice(5).trim();
  if (!data || data === "[DONE]") return;
  readAnswer(JSON.parse(data));
}
function readAnswer(answer) {
  if (answer.error) throw Object.assign(new Error("model"), { details: answer.error.message ?? JSON.stringify(answer.error) });
  const choice = answer.choices?.[0];
  if (!choice) return;
  const part = choice.delta ?? choice.message ?? {};
  if (typeof part.content === "string" && part.content) post("text", part.content);
  else if (part.reasoning_content || part.reasoning) post("thinking");
  if (choice.finish_reason === "length") post("cut");
}

async function send({ url, key, body }) {
  const response = await fetch(url, {
    method: body ? "POST" : "GET",
    headers: { ...(body && { "Content-Type": "application/json" }), ...(key && { Authorization: `Bearer ${key}` }) },
    body: body && JSON.stringify(body),
    credentials: "omit",
    referrerPolicy: "no-referrer",
    cache: "no-store",
    // The user agreed to this address, not to wherever it might point next.
    redirect: "error",
  });
  if (!response.ok) return post("status", { status: response.status, details: (await response.text()).slice(0, 2000) });
  if (!body) return post("models", await response.json());
  if (!response.headers.get("content-type")?.includes("text/event-stream")) {
    readAnswer(await response.json());
    return post("done");
  }
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let rest = "";
  for (;;) {
    const { done, value } = await reader.read();
    const lines = (rest + (value ?? "")).split(/\r?\n/);
    rest = done ? "" : lines.pop();
    lines.forEach(readEvent);
    if (done) return post("done");
  }
}

self.onmessage = ({ data }) =>
  send(data).catch((error) => post("failed", { network: error instanceof TypeError, details: error.details ?? String(error.message ?? error) }));
