/** Talks to public/request-worker.js, the one part of the API client that may reach other sites. */
import type { Wire } from "@/bridge/api";

export interface Answer {
  status: number;
  statusText: string;
  headers: [string, string][];
  url: string;
  redirected: boolean;
  ms: number;
  size: number;
  /** Longer than the most that is kept. */
  cut: boolean;
  binary: boolean;
  bytes: Uint8Array<ArrayBuffer>;
}

const WORKER = "/request-worker.js";
const WAIT_MS = 60_000;

export function send(wire: Wire, signal: AbortSignal): Promise<Answer> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(WORKER);
    const end = () => {
      worker.terminate();
      clearTimeout(timer);
      signal.removeEventListener("abort", stopped);
    };
    const stop = (reason: string) => {
      end();
      reject(new Error(reason));
    };
    const stopped = () => stop("cancelled");
    const timer = setTimeout(() => stop("timeout"), WAIT_MS);
    signal.addEventListener("abort", stopped);
    worker.onerror = () => stop("worker");
    worker.onmessage = ({ data }) => {
      if (data.type === "failed") return stop(String(data.value));
      end();
      resolve(data.value as Answer);
    };
    worker.postMessage({ type: "send", wire });
  });
}

export interface Line {
  at: number;
  way: "in" | "out" | "note";
  text: string;
}

export function openSocket(url: string, on: { line: (line: Line) => void; state: (open: boolean) => void }) {
  const worker = new Worker(WORKER);
  const note = (text: string, way: Line["way"] = "note") => on.line({ at: Date.now(), way, text });
  const end = () => {
    worker.terminate();
    on.state(false);
  };
  worker.onmessage = ({ data }) => {
    if (data.type === "open") {
      note("Connected");
      on.state(true);
    } else if (data.type === "message") note(String(data.value), "in");
    else if (data.type === "socket-error") note("The connection failed. Check the address, and that the server accepts this site.");
    else if (data.type === "closed") {
      note(`Closed (${data.value.code}${data.value.reason ? `: ${data.value.reason}` : ""})`);
      end();
    } else if (data.type === "failed") {
      note(String(data.value));
      end();
    }
  };
  worker.postMessage({ type: "connect", url });
  return {
    say(text: string) {
      worker.postMessage({ type: "say", text });
      note(text, "out");
    },
    close: () => worker.postMessage({ type: "close" }),
    drop: () => worker.terminate(),
  };
}
