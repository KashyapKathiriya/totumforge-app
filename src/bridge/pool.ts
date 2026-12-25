import { ToolError, type ToolErrorInfo } from "@/engine/core/contract";
import type { CallName, Calls, Request, Response } from "@/engine/protocol";

interface Job {
  id: number;
  request: Request;
  timeout?: number;
  signal?: AbortSignal;
  onProgress?: (fraction: number, label?: string) => void;
  resolve: (value: unknown) => void;
  reject: (error: ToolError) => void;
  /** Removes the timer and the abort listener. */
  clear: () => void;
}
interface Slot {
  worker: Worker;
  job: Job | null;
  /** To be ended once its job is done. */
  old?: boolean;
}

/** How long a cancelled run may take to stop by itself before its worker is ended. */
const GRACE = 250;
const CANCELLED: ToolErrorInfo = { code: "cancelled", message: "Stopped." };

/**
 * Runs each job in its own background worker and reuses idle ones.
 * One job per worker means a stuck job can be ended without touching the others.
 */
export class WorkerPool {
  private slots: Slot[] = [];
  private queue: Job[] = [];
  private nextId = 1;

  constructor(
    private readonly create: () => Worker,
    private readonly size: number,
  ) {}

  call<K extends CallName>(call: K, args: Calls[K]["args"], more: Pick<Job, "timeout" | "signal" | "onProgress"> = {}): Promise<Calls[K]["result"]> {
    return new Promise<unknown>((resolve, reject) => {
      if (more.signal?.aborted) return reject(toError(CANCELLED));
      const id = this.nextId++;
      const job: Job = { id, request: { type: "call", id, call, args } as Request, ...more, resolve, reject, clear: () => {} };
      const abort = () => this.cancel(job);
      more.signal?.addEventListener("abort", abort, { once: true });
      job.clear = () => more.signal?.removeEventListener("abort", abort);
      this.queue.push(job);
      this.next();
    }) as Promise<Calls[K]["result"]>;
  }

  /** Replaces every worker. A busy one finishes its job first. */
  recycle() {
    for (const slot of this.slots) slot.old = true;
    for (const slot of this.slots.filter((s) => !s.job)) this.drop(slot);
  }

  private drop(slot: Slot) {
    slot.worker.terminate();
    this.slots = this.slots.filter((s) => s !== slot);
  }

  private next() {
    while (this.queue.length) {
      let slot = this.slots.find((s) => !s.job);
      if (!slot && this.slots.length < this.size) slot = this.open();
      if (!slot) return;
      this.start(slot, this.queue.shift()!);
    }
  }

  private open(): Slot {
    const slot: Slot = { worker: this.create(), job: null };
    slot.worker.addEventListener("message", ({ data }: MessageEvent<Response>) => {
      const job = slot.job;
      if (!job || job.id !== data.id) return;
      if (data.type === "progress") return job.onProgress?.(data.fraction, data.label);
      this.finish(slot, () => (data.type === "error" ? job.reject(toError(data.error)) : job.resolve(data.result)));
    });
    slot.worker.addEventListener("error", (event) => {
      event.preventDefault();
      const error: ToolErrorInfo = {
        code: "internal",
        message: "The tool engine stopped.",
        fix: "Try again. If it keeps happening, reload the page.",
        details: event.message,
      };
      this.end(slot, error);
    });
    this.slots.push(slot);
    return slot;
  }

  private start(slot: Slot, job: Job) {
    slot.job = job;
    if (job.timeout) {
      const timer = setTimeout(() => {
        this.end(slot, {
          code: "too_large",
          message: "This took too long and was stopped.",
          fix: "Try a smaller or simpler input.",
        });
      }, job.timeout);
      const clear = job.clear;
      job.clear = () => {
        clearTimeout(timer);
        clear();
      };
    }
    slot.worker.postMessage(job.request);
  }

  private finish(slot: Slot, settle: () => void) {
    slot.job?.clear();
    slot.job = null;
    if (slot.old) this.drop(slot);
    settle();
    this.next();
  }

  /** Ends the worker itself. The pool opens a new one when it is needed. */
  private end(slot: Slot, error: ToolErrorInfo) {
    this.drop(slot);
    const job = slot.job;
    this.finish(slot, () => job?.reject(toError(error)));
  }

  private cancel(job: Job) {
    const slot = this.slots.find((s) => s.job === job);
    // The caller hears at once. The worker gets a moment to stop, so it can be reused.
    job.clear();
    job.reject(toError(CANCELLED));
    if (!slot) {
      this.queue = this.queue.filter((j) => j !== job);
      return;
    }
    slot.worker.postMessage({ type: "cancel", id: job.id } satisfies Request);
    setTimeout(() => {
      if (slot.job === job) this.end(slot, CANCELLED);
    }, GRACE);
  }
}

const toError = ({ code, message, ...more }: ToolErrorInfo) => new ToolError(code, message, more);
