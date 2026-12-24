import { getTool, run } from "@/bridge";
import { changeSession, getSession, type FileEntry } from "./sessions";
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

  const work = async () => {
    for (let id = waiting.shift(); id !== undefined && !signal.aborted; id = waiting.shift()) {
      const entry = find(slug, id);
      if (!entry) continue;
      const current = id;
      update(slug, current, { status: "running" });
      try {
        const { output } = await runEntry(slug, entry, signal, (fraction, label) => {
          if (!signal.aborted) update(slug, current, { progress: { fraction, label } });
        });
        update(slug, current, { status: "done", output, progress: undefined });
      } catch (error) {
        if (!signal.aborted) update(slug, current, { status: "failed", error: toErrorInfo(error), progress: undefined });
      }
    }
  };
  // A tool with a large engine runs one file at a time, so the engine is only loaded once.
  await Promise.all(Array.from({ length: getTool(slug)!.asset ? 1 : 3 }, work));
}

/** Stops the batch. Finished files stay available. */
export function stopBatch(slug: string) {
  batches.get(slug)?.abort();
  changeSession(slug, ({ files }) => ({
    files: files.map((entry) => (isBusy(entry) ? { ...entry, status: "ready", progress: undefined } : entry)),
  }));
}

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
