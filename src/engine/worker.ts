import type { EngineFile } from "./core/contract";
import { sniffFile } from "./core/files";
import { detectText, parseCommand } from "./detect";
import type { Request, Response } from "./protocol";
import { describeError, loadTool, runTool, sampleFiles } from "./run";

/** The engine's only door. It runs in a background worker, so it cannot touch the page. */

const running = new Map<number, AbortController>();
const post = (message: Response) => self.postMessage(message);

const identify = (files: EngineFile[]) => Promise.all(files.map(async (file) => ({ ...file, type: await sniffFile(file.blob) })));

async function answer(request: Exclude<Request, { type: "cancel" }>): Promise<unknown> {
  switch (request.call) {
    case "detect":
      return detectText(request.args.text);
    case "command":
      return parseCommand(request.args.line);
    case "identify":
      return identify(request.args.files);
    case "load":
      return loadTool(request.args.slug);
    case "samples":
      return sampleFiles(request.args.slug);
    case "run": {
      const { slug, inputs, options } = request.args;
      const controller = new AbortController();
      running.set(request.id, controller);
      const started = performance.now();
      const output = await runTool(slug, inputs, options, {
        signal: controller.signal,
        progress: (fraction, label) => post({ type: "progress", id: request.id, fraction, label }),
      });
      controller.signal.throwIfAborted();
      return { output, milliseconds: performance.now() - started };
    }
  }
}

self.addEventListener("message", async ({ data }: MessageEvent<Request>) => {
  if (data.type === "cancel") return running.get(data.id)?.abort();
  try {
    post({ type: "result", id: data.id, result: await answer(data) });
  } catch (error) {
    post({ type: "error", id: data.id, error: describeError(error) });
  } finally {
    running.delete(data.id);
  }
});
