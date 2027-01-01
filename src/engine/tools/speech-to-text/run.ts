import { env, pipeline, type AutomaticSpeechRecognitionPipeline } from "@huggingface/transformers";
import { gunzipSync } from "fflate";
import { ToolError, type FileItem, type RunContext, type RunTool } from "../../core/contract";
import { fetchModel, modelUrl } from "../../core/models";
import { count, textOutput } from "../../core/text";
import { spoken } from "./languages";
import { readWav, toSrt, type Part } from "./srt";
import { Runtime, wordsToParts, wordsToText, type Model } from "./tinyasr";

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

// TinyASR (Telegram), Apache-2.0: one file per group of languages, and a voice detector and paragraph model for all.
const TINY_REPO = "TelegramMessenger/TinyASR";
const TINY_REVISION = "5a28c46e018f4bf51b8d77e3f8d0a632bfd948be";
const tinyFile = (name: string) => modelUrl(TINY_REPO, TINY_REVISION, `models/${name}`);

let tiny: Runtime | null = null;
let held: { pack: string; model: Model } | null = null;

async function unpack(cache: Cache, url: string) {
  const stored = await cache.match(url);
  if (!stored) throw new ToolError("asset_unavailable", "The model is missing from this browser.", { fix: "Run it again to download it." });
  return gunzipSync(new Uint8Array(await stored.arrayBuffer()));
}

async function listener(cache: Cache, pack: string): Promise<Model> {
  if (held?.pack === pack) return held.model;
  if (!tiny) {
    const engine = await fetch(`${self.location.origin}/tinyasr.wasm`);
    if (!engine.ok) throw new ToolError("asset_unavailable", "The speech engine could not be loaded.", { fix: "Reload the page and try again." });
    const [vad, paragraphs] = await Promise.all([unpack(cache, tinyFile("silero_vad.onnx.gz")), unpack(cache, tinyFile("tinypar.tpar.gz"))]);
    try {
      tiny = new Runtime(await engine.arrayBuffer(), vad, paragraphs);
    } catch (error) {
      throw new ToolError("browser_unsupported", "This browser cannot run the speech engine.", {
        fix: "Use a current version of Chrome, Edge, Firefox or Safari.",
        details: String(error),
      });
    }
  }
  held?.model.close();
  held = null;
  const model = tiny.load(await unpack(cache, tinyFile(`${pack}.tzf.gz`)));
  held = { pack, model };
  return model;
}

async function listenWithTiny(sound: Float32Array, seconds: number, options: Record<string, unknown>, context: RunContext) {
  const language = spoken(String(options.spoken));
  if (!language) throw new ToolError("invalid_input", "That language is not offered.", { fix: "Pick one from the list." });
  const cache = await fetchModel(
    [tinyFile(`${language.pack}.tzf.gz`), tinyFile("silero_vad.onnx.gz"), tinyFile("tinypar.tpar.gz")],
    context,
  );
  context.progress(0.5, "Loading the model");
  const model = await listener(cache, language.pack);
  const name = model.languages().find((each) => each.toLowerCase() === language.code.toLowerCase());
  if (!name) throw new ToolError("internal", `The model file does not know ${language.label}.`, { details: model.languages().join(", ") });
  context.progress(0.55, "Listening");
  const words = model.transcribe(sound, name, {
    signal: context.signal,
    progress: (done) => context.progress(0.55 + done * 0.44, "Listening"),
  });
  context.signal.throwIfAborted();
  const text = wordsToText(words, language.solid);
  const value = options.format === "srt" ? toSrt(wordsToParts(words, language.solid), seconds) : text;
  return { value, text };
}

export const run: RunTool = async (inputs, options, context) => {
  const [file] = inputs.files as FileItem[];
  const sound = readWav(await file.blob.arrayBuffer());
  const seconds = sound.length / RATE;
  if (seconds > MOST_MINUTES * 60)
    throw new ToolError("too_large", `That is over ${MOST_MINUTES} minutes.`, { fix: "Trim it into shorter parts first." });
  if (options.engine !== "whisper") {
    const { value, text } = await listenWithTiny(sound, seconds, options, context);
    if (!value) throw new ToolError("invalid_input", "No speech was found.", { fix: "Check the file has sound, and the language chosen." });
    const words = text.split(/\s+/).filter(Boolean).length;
    return { ...textOutput(value, [count(words, "word"), `${Math.round(seconds)} s of sound`]), wrap: true };
  }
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
