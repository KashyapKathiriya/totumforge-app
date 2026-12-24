import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { Request, Response } from "@/engine/protocol";
import { WorkerPool } from "@/bridge/pool";

class FakeWorker extends EventTarget {
  static all: FakeWorker[] = [];
  sent: Request[] = [];
  ended = false;
  constructor() {
    super();
    FakeWorker.all.push(this);
  }
  postMessage(message: Request) {
    this.sent.push(message);
  }
  terminate() {
    this.ended = true;
  }
  reply(message: Omit<Extract<Response, { type: "result" }>, "id"> | Omit<Extract<Response, { type: "progress" }>, "id">) {
    const call = this.sent.filter((m) => m.type === "call").at(-1)!;
    this.dispatchEvent(new MessageEvent("message", { data: { ...message, id: call.id } }));
  }
}
const open = (size: number) => new WorkerPool(() => new FakeWorker() as unknown as Worker, size);

beforeEach(() => {
  FakeWorker.all = [];
  vi.useFakeTimers();
});
afterEach(() => void vi.useRealTimers());

test("reuses idle workers and queues past the limit", async () => {
  const pool = open(2);
  const results = ["a", "b", "c"].map((text) => pool.call("detect", { text }));
  expect(FakeWorker.all).toHaveLength(2);
  FakeWorker.all[0].reply({ type: "result", result: [] });
  expect(await results[0]).toEqual([]);
  expect(FakeWorker.all[0].sent).toHaveLength(2);
  expect(FakeWorker.all).toHaveLength(2);
});

test("reports progress", async () => {
  const seen: number[] = [];
  const call = open(1).call("detect", { text: "" }, { onProgress: (fraction) => seen.push(fraction) });
  FakeWorker.all[0].reply({ type: "progress", fraction: 0.5 });
  FakeWorker.all[0].reply({ type: "result", result: [] });
  await call;
  expect(seen).toEqual([0.5]);
});

test("cancels at once, then ends a worker that does not stop", async () => {
  const pool = open(1);
  const controller = new AbortController();
  const call = pool.call("detect", { text: "a" }, { signal: controller.signal });
  const next = pool.call("detect", { text: "b" });
  controller.abort();
  await expect(call).rejects.toMatchObject({ info: { code: "cancelled" } });
  expect(FakeWorker.all[0].sent.at(-1)).toMatchObject({ type: "cancel" });
  vi.advanceTimersByTime(300);
  expect(FakeWorker.all[0].ended).toBe(true);
  FakeWorker.all[1].reply({ type: "result", result: [] });
  expect(await next).toEqual([]);
});

test("keeps a worker that stops in time", async () => {
  const controller = new AbortController();
  const call = open(1).call("detect", { text: "a" }, { signal: controller.signal });
  controller.abort();
  await expect(call).rejects.toThrow("Stopped.");
  FakeWorker.all[0].reply({ type: "result", result: [] });
  vi.advanceTimersByTime(300);
  expect(FakeWorker.all[0].ended).toBe(false);
});

test("drops a cancelled job that has not started", async () => {
  const pool = open(1);
  const controller = new AbortController();
  void pool.call("detect", { text: "a" });
  const waiting = pool.call("detect", { text: "b" }, { signal: controller.signal });
  controller.abort();
  await expect(waiting).rejects.toThrow("Stopped.");
  FakeWorker.all[0].reply({ type: "result", result: [] });
  expect(FakeWorker.all[0].sent).toHaveLength(1);
});

test("ends a job that takes too long", async () => {
  const call = open(1).call("detect", { text: "" }, { timeout: 1000 });
  vi.advanceTimersByTime(1000);
  await expect(call).rejects.toMatchObject({ info: { code: "too_large" } });
  expect(FakeWorker.all[0].ended).toBe(true);
});
