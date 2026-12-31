/** The SQL playground's engine as the interface uses it: a database in a worker. */
import type { Ran, TableInfo } from "@/engine/database/database";

export { MOST_BYTES, quoteName, type Cell, type Ran, type Result, type TableInfo } from "@/engine/database/database";
export { SAMPLE_SQL } from "@/engine/database/sample";

export type Ask =
  | { type: "open"; bytes: Uint8Array | null }
  | { type: "run"; sql: string }
  | { type: "import"; name: string; text: string };

export type Reply =
  | { ok: true; tables: TableInfo[]; ran?: Ran; imported?: { table: string; rows: number }; failed?: string; bytes?: Uint8Array<ArrayBuffer>; tooBig: boolean }
  | { ok: false; error: string };

export type Answer = Extract<Reply, { ok: true }>;

export function openDatabase() {
  const worker = new Worker(new URL("./database.worker.ts", import.meta.url), { type: "module" });
  const waiting = new Map<number, { resolve: (answer: Answer) => void; reject: (error: Error) => void }>();
  let next = 0;
  const fail = (message: string) => {
    for (const one of waiting.values()) one.reject(new Error(message));
    waiting.clear();
  };
  worker.onmessage = ({ data }: MessageEvent<Reply & { id: number }>) => {
    const one = waiting.get(data.id);
    waiting.delete(data.id);
    if (data.ok) one?.resolve(data);
    else one?.reject(new Error(data.error));
  };
  worker.onerror = () => fail("The database could not start. Reload the page.");
  return {
    ask(message: Ask): Promise<Answer> {
      return new Promise((resolve, reject) => {
        const id = ++next;
        waiting.set(id, { resolve, reject });
        worker.postMessage({ id, ...message });
      });
    },
    /** Ends the worker, and with it a query that will not finish. */
    stop(reason = "stopped") {
      worker.terminate();
      fail(reason);
    },
  };
}
