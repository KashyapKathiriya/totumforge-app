/** AI models: fetched once from huggingface.co by public/download-worker.js, then read from this browser. */
import { ToolError, type RunContext } from "./contract";

/** Not under the app's own cache prefix, so a new build does not throw the models away. */
export const MODEL_CACHE = "models-v1";

/** A file at one fixed version, so that what runs is what was tested. */
export const modelUrl = (repo: string, revision: string, file: string) => `https://huggingface.co/${repo}/resolve/${revision}/${file}`;

const failed = (details: string) =>
  new ToolError("asset_unavailable", "The model could not be downloaded.", { fix: "Check your connection and try again.", details });

/** Makes sure these files are in the browser. */
export async function fetchModel(urls: string[], { signal, progress }: RunContext): Promise<Cache> {
  if (typeof caches !== "object" || typeof Worker !== "function")
    throw new ToolError("browser_unsupported", "This browser cannot keep AI models.", { fix: "Use a current browser, outside private browsing." });
  const cache = await caches.open(MODEL_CACHE);
  const missing: string[] = [];
  for (const url of urls) if (!(await cache.match(url))) missing.push(url);
  if (!missing.length) return cache;
  const worker = new Worker(`${self.location.origin}/download-worker.js`);
  try {
    await new Promise<void>((resolve, reject) => {
      signal.addEventListener("abort", () => reject(new DOMException("Stopped", "AbortError")), { once: true });
      worker.onerror = () => reject(failed("The downloader did not start."));
      worker.onmessage = ({ data }: MessageEvent<{ type: string; value: unknown }>) => {
        if (data.type === "progress") progress(Number(data.value) * 0.5, "Downloading the model, once");
        else if (data.type === "done") resolve();
        else reject(failed(String(data.value)));
      };
      worker.postMessage({ cache: MODEL_CACHE, urls: missing });
    });
  } finally {
    worker.terminate();
  }
  return cache;
}
