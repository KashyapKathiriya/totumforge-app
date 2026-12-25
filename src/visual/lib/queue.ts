import { createStore } from "./store";

/**
 * One queue for every batch, so that several of them together never take more of the engine than one would,
 * and a worker stays free for the tool being typed in.
 */
type Release = () => void;
interface Waiting {
  key: string;
  max: number;
  start: () => void;
}

export function createGate(limit: () => number) {
  /** While true, running jobs finish but no new one starts. */
  const paused = createStore(false);
  const running = new Map<string, number>();
  let active = 0;
  const waiting: Waiting[] = [];

  const next = () => {
    while (!paused.get() && active < limit()) {
      const at = waiting.findIndex(({ key, max }) => (running.get(key) ?? 0) < max);
      if (at < 0) return;
      waiting.splice(at, 1)[0].start();
    }
  };
  paused.subscribe(next);

  /** Waits for a turn and gives back the function that ends it. Null when stopped while waiting. */
  const enter = (key: string, max: number, signal: AbortSignal) =>
    new Promise<Release | null>((resolve) => {
      if (signal.aborted) return resolve(null);
      const abort = () => {
        waiting.splice(waiting.indexOf(job), 1);
        resolve(null);
      };
      const job: Waiting = {
        key,
        max,
        start: () => {
          signal.removeEventListener("abort", abort);
          active++;
          running.set(key, (running.get(key) ?? 0) + 1);
          let done = false;
          resolve(() => {
            if (done) return;
            done = true;
            active--;
            running.set(key, running.get(key)! - 1);
            next();
          });
        },
      };
      signal.addEventListener("abort", abort, { once: true });
      waiting.push(job);
      next();
    });
  return { paused, enter };
}

/** The bridge keeps two to four workers. One less than that leaves room for live typing. */
export const queue = createGate(() => Math.max(1, Math.min(3, (navigator.hardwareConcurrency || 4) - 2)));
