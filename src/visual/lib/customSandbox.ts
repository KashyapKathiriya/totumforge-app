/**
 * Runs code that the user wrote, away from the app.
 *
 * The code runs in a worker that is made inside a hidden frame with `sandbox="allow-scripts"`. Without
 * allow-same-origin the frame has its own empty origin, so there is no storage, cookie or app page to reach.
 * The frame adds a policy of its own on top of the app's headers that allows no connection at all, which the
 * worker inherits. A worker also has no page to move to another address, and an endless loop in it does not
 * freeze the app, so it can be ended.
 */
export const SANDBOX = "allow-scripts";
export const SANDBOX_POLICY = "default-src 'none'; script-src 'unsafe-inline' blob:; worker-src blob:";
export const TIME_LIMIT = 10_000;
const MAX_RESULT = 2_000_000;

export interface SandboxReply {
  ok: boolean;
  /** The result, or what went wrong. */
  text: string;
}

// One line, so that the line numbers of errors are only off by one.
const HEAD = `(()=>{const send=self.postMessage.bind(self);addEventListener("message",async(event)=>{try{if(typeof run!=="function")throw new Error("Write a function named run.");const value=await run(event.data.inputs,event.data.options);if(value===undefined||value===null)throw new Error("run returned nothing.");const text=typeof value==="string"?value:JSON.stringify(value,null,2);if(typeof text!=="string")throw new Error("run must return text, or data that can be written as JSON.");if(text.length>${MAX_RESULT})throw new Error("The result is too long.");send({ok:true,text})}catch(error){send({ok:false,text:String((error&&error.message)||error)})}},{once:true})})();`;

export const workerSource = (code: string) => `${HEAD}\n${code}`;

// The user's code is never written into this page. It arrives as a message and only the worker reads it.
const HOST = `addEventListener("message", function start(event) {
  if (event.source !== parent) return;
  removeEventListener("message", start);
  const { source, inputs, options } = event.data;
  const send = (reply) => parent.postMessage(reply, "*");
  try {
    const worker = new Worker(URL.createObjectURL(new Blob([source], { type: "text/javascript" })));
    worker.onmessage = (message) => send(message.data);
    worker.onerror = (error) => {
      error.preventDefault();
      send({ ok: false, text: (error.message || "The code could not start.") + (error.lineno > 1 ? " (line " + (error.lineno - 1) + ")" : "") });
    };
    worker.postMessage({ inputs, options });
  } catch (error) {
    send({ ok: false, text: String(error) });
  }
});`;

export const SANDBOX_PAGE = `<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${SANDBOX_POLICY}"><script>${HOST}</script>`;

/** Call only when the user asks to run. Aborting the signal ends the code, and the promise then never settles. */
export function runInSandbox(code: string, inputs: object, options: object, signal: AbortSignal): Promise<SandboxReply> {
  return new Promise((resolve) => {
    const frame = document.createElement("iframe");
    frame.setAttribute("sandbox", SANDBOX);
    frame.hidden = true;
    frame.title = "Custom tool sandbox";
    frame.srcdoc = SANDBOX_PAGE;
    // Removing the frame ends its worker.
    const close = () => {
      clearTimeout(timer);
      window.removeEventListener("message", receive);
      signal.removeEventListener("abort", close);
      frame.remove();
    };
    const finish = (reply: SandboxReply) => {
      close();
      resolve(reply);
    };
    const receive = (event: MessageEvent) => {
      if (event.source !== frame.contentWindow) return;
      const { ok, text } = (event.data ?? {}) as Partial<SandboxReply>;
      if (typeof ok === "boolean" && typeof text === "string") finish({ ok, text: text.slice(0, MAX_RESULT) });
    };
    const timer = setTimeout(
      () => finish({ ok: false, text: `Stopped after ${TIME_LIMIT / 1000} seconds. Look for a loop that never ends.` }),
      TIME_LIMIT,
    );
    window.addEventListener("message", receive);
    signal.addEventListener("abort", close);
    frame.addEventListener("load", () => frame.contentWindow?.postMessage({ source: workerSource(code), inputs, options }, "*"), { once: true });
    document.body.append(frame);
    if (signal.aborted) close();
  });
}
