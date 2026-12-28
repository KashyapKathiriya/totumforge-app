/** Runs a model on this device. The runtime's files are copied to public/vendor/ort by scripts/copy-assets.mjs. */
import * as ort from "onnxruntime-web/wasm";
import type { RunContext } from "./contract";
import { fetchModel } from "./models";

export { ort };

// Loading a model takes seconds, so it stays ready while this worker lives.
const sessions = new Map<string, Promise<ort.InferenceSession>>();

export async function openModel(url: string, context: RunContext): Promise<ort.InferenceSession> {
  const cache = await fetchModel([url], context);
  context.progress(0.5, "Loading the model");
  ort.env.wasm.wasmPaths = `${self.location.origin}/vendor/ort/`;
  ort.env.wasm.numThreads = 1;
  let session = sessions.get(url);
  if (!session) {
    session = cache.match(url).then(async (found) => ort.InferenceSession.create(new Uint8Array(await found!.arrayBuffer())));
    sessions.set(url, session);
    session.catch(() => sessions.delete(url));
  }
  return session;
}

/** The picture's colours as the planes a model reads: all red, then all green, then all blue. */
export function planes(rgba: Uint8ClampedArray, mean: number[], spread: number[], scale = 255): Float32Array {
  const pixels = rgba.length / 4;
  const out = new Float32Array(pixels * 3);
  for (let c = 0; c < 3; c++) for (let i = 0; i < pixels; i++) out[c * pixels + i] = (rgba[i * 4 + c] / scale - mean[c]) / spread[c];
  return out;
}
