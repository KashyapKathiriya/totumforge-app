import { getTool, run } from "@/bridge";
import { queue } from "./queue";
import { allSessions, changeSession, getSession, type FileEntry } from "./sessions";
import { toErrorInfo } from "./useRun";

/** Runs a tool once per file. It lives outside the page, so a batch goes on while another tool is open. */

const batches = new Map<string, AbortController>();
const previews = new Map<string, AbortController>();

const update = (slug: string, id: number, change: Partial<FileEntry>) =>
  changeSession(slug, ({ files }) => ({ files: files.map((entry) => (entry.id === id ? { ...entry, ...change } : entry)) }));
const find = (slug: string, id: number) => getSession(slug).files.find((entry) => entry.id === id);

const isBusy = (entry: FileEntry) => entry.status === "waiting" || entry.status === "running";
export const batchRunning = (files: FileEntry[]) => files.some(isBusy);

const runEntry = (slug: string, entry: FileEntry, signal: AbortSignal, onProgress?: (fraction: number, label?: string) => void) =>
  run(slug, { [getTool(slug)!.inputs[0].id]: [{ ...entry.file, fields: entry.fields }] }, getSession(slug).options, { signal, onProgress });

export async function startBatch(slug: string, ids: number[]) {
  if (batchRunning(getSession(slug).files) || !ids.length) return;
  previews.get(slug)?.abort();
  const controller = new AbortController();
  batches.set(slug, controller);
  const { signal } = controller;
  const waiting = [...ids];
  for (const id of ids) update(slug, id, { status: "waiting", output: undefined, error: undefined });

  // A tool with a large engine runs one file at a time, so the engine is only loaded once.
  const most = getTool(slug)!.asset ? 1 : 3;
  const work = async () => {
    while (waiting.length && !signal.aborted) {
      const release = await queue.enter(slug, most, signal);
      if (!release) return;
      try {
        const id = waiting.shift();
        const entry = id === undefined ? undefined : find(slug, id);
        if (entry) await runOne(slug, entry, signal);
      } finally {
        release();
      }
    }
  };
  await Promise.all(Array.from({ length: most }, work));
  releasePause();
}

/** A pause belongs to the work that was waiting. With none left, the next batch starts at once. */
function releasePause() {
  if (!busyBatches(allSessions()).length) queue.paused.set(false);
}

async function runOne(slug: string, entry: FileEntry, signal: AbortSignal) {
  const { id } = entry;
  update(slug, id, { status: "running" });
  const used = getSession(slug).options;
  try {
    const { output } = await runEntry(slug, entry, signal, (fraction, label) => {
      if (!signal.aborted) update(slug, id, { progress: { fraction, label } });
    });
    // The options can change while a file is being made. Its result is then already out of date.
    const status = getSession(slug).options === used ? "done" : "outdated";
    if (!signal.aborted) update(slug, id, { status, output, progress: undefined });
  } catch (error) {
    if (!signal.aborted) update(slug, id, { status: "failed", error: toErrorInfo(error), progress: undefined });
  }
}

/** Stops the batch. Finished files stay available. */
export function stopBatch(slug: string) {
  batches.get(slug)?.abort();
  changeSession(slug, ({ files }) => ({
    files: files.map((entry) => (isBusy(entry) ? { ...entry, status: "ready", progress: undefined } : entry)),
  }));
  releasePause();
}

/** Every tool with files still to do, with how far along it is. */
export const busyBatches = (sessions: Record<string, { files: FileEntry[] }>) =>
  Object.entries(sessions).flatMap(([slug, { files }]) => {
    if (!batchRunning(files)) return [];
    const done = files.filter((entry) => entry.status === "done" || entry.status === "outdated" || entry.status === "failed").length;
    return [{ slug, done, total: done + files.filter(isBusy).length }];
  });

/** Shows the result for one file before the whole batch runs. */
export async function previewFile(slug: string, id: number) {
  previews.get(slug)?.abort();
  const entry = find(slug, id);
  if (!entry || isBusy(entry) || entry.status === "done") return;
  const controller = new AbortController();
  previews.set(slug, controller);
  try {
    const { output } = await runEntry(slug, entry, controller.signal);
    if (!controller.signal.aborted) update(slug, id, { status: "ready", output, error: undefined });
  } catch (error) {
    if (!controller.signal.aborted) update(slug, id, { status: "failed", error: toErrorInfo(error) });
  }
}
