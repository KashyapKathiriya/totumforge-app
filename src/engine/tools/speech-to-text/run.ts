import { env, pipeline, type AutomaticSpeechRecognitionPipeline } from "@huggingface/transformers";
import { ToolError, type FileItem, type RunTool } from "../../core/contract";
import { fetchModel, modelUrl } from "../../core/models";
import { count, textOutput } from "../../core/text";
import { readWav, toSrt, type Part } from "./srt";

// Whisper tiny, Apache-2.0.
const REPO = "Xenova/whisper-tiny";
const REVISION = "5332fcc35e32a33b86612b9a57a89be7906102b1";
const FILES = [
  "config.json",
  "generation_config.json",
  "preprocessor_config.json",
  "tokenizer.json",
  "tokenizer_config.json",
  "onnx/encoder_model_quantized.onnx",
  "onnx/decoder_model_merged_quantized.onnx",
];
const RATE = 16000;
const MOST_MINUTES = 60;

let recognizer: Promise<AutomaticSpeechRecognitionPipeline> | null = null;

function load(cache: Cache) {
  // Everything was fetched by the downloader. The library reads it from there and asks nothing of the network.
  env.allowLocalModels = false;
  env.useBrowserCache = false;
  env.useWasmCache = false;
  env.useCustomCache = true;
  env.customCache = { match: async (url: string) => cache.match(url), put: async () => {} };
  env.backends.onnx.wasm!.wasmPaths = `${self.location.origin}/vendor/ort/`;
  env.backends.onnx.wasm!.numThreads = 1;
  recognizer ??= pipeline("automatic-speech-recognition", REPO, { revision: REVISION, dtype: "q8", device: "wasm" }).catch((error: unknown) => {
    recognizer = null;
    throw error;
  }) as Promise<AutomaticSpeechRecognitionPipeline>;
  return recognizer;
}

export const run: RunTool = async (inputs, options, context) => {
  const [file] = inputs.files as FileItem[];
  const sound = readWav(await file.blob.arrayBuffer());
  const seconds = sound.length / RATE;
  if (seconds > MOST_MINUTES * 60)
    throw new ToolError("too_large", `That is over ${MOST_MINUTES} minutes.`, { fix: "Trim it into shorter parts first." });
  const cache = await fetchModel(
    FILES.map((name) => modelUrl(REPO, REVISION, name)),
    context,
  );
  context.progress(0.5, "Loading the model");
  const transcribe = await load(cache);
  context.signal.throwIfAborted();
  context.progress(0.6, "Listening");
  const result = await transcribe(sound, {
    language: String(options.language),
    task: "transcribe",
    return_timestamps: true,
    chunk_length_s: 30,
    stride_length_s: 5,
  });
  context.signal.throwIfAborted();
  const { text, chunks = [] } = result as { text: string; chunks?: Part[] };
  const value = options.format === "srt" ? toSrt(chunks, seconds) : text.trim();
  if (!value) throw new ToolError("invalid_input", "No speech was found.", { fix: "Check the file has sound, and the language chosen." });
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return { ...textOutput(value, [count(words, "word"), `${Math.round(seconds)} s of sound`]), wrap: true };
};
