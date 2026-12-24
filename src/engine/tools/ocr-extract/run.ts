import Tesseract, { PSM } from "tesseract.js";
import { ToolError, type FileItem, type RunTool } from "../../core/contract";
import { openImage } from "../../core/image";
import { count, textOutput } from "../../core/text";

// Copied from node_modules by scripts/copy-assets.mjs, so nothing is fetched from another site.
const ASSETS = "/vendor/tesseract";

const MODES: Record<string, PSM> = {
  auto: PSM.AUTO,
  block: PSM.SINGLE_BLOCK,
  line: PSM.SINGLE_LINE,
  sparse: PSM.SPARSE_TEXT,
};

// Loading takes seconds, so the recognizer stays ready while this worker lives.
let recognizer: Promise<Tesseract.Worker> | null = null;
let report: (message: Tesseract.LoggerMessage) => void = () => {};

function load(): Promise<Tesseract.Worker> {
  const origin = self.location.origin;
  recognizer ??= Tesseract.createWorker("eng", Tesseract.OEM.LSTM_ONLY, {
    workerPath: `${origin}${ASSETS}/worker.min.js`,
    corePath: `${origin}${ASSETS}/core`,
    langPath: `${origin}${ASSETS}/lang`,
    workerBlobURL: false,
    logger: (message) => report(message),
    errorHandler: () => {},
  }).catch((error: unknown) => {
    recognizer = null;
    throw new ToolError("asset_unavailable", "The text recognition files could not be loaded.", {
      fix: "Check your connection to this app and try again.",
      details: error instanceof Error ? error.message : String(error),
    });
  });
  return recognizer;
}

export const run: RunTool = async (inputs, options, { signal, progress }) => {
  const [file] = inputs.files as FileItem[];
  // Decoding here covers every format the browser can open, and gives a clear reason when it cannot.
  const image = await openImage(file);
  const canvas = new OffscreenCanvas(image.width, image.height);
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#fff";
  context.fillRect(0, 0, image.width, image.height);
  context.drawImage(image, 0, 0);
  image.close();

  report = ({ status, progress: fraction }) =>
    status === "recognizing text" ? progress(0.2 + fraction * 0.8, "Reading the image") : progress(fraction * 0.2, "Loading text recognition");
  const worker = await load();
  signal.throwIfAborted();
  await worker.setParameters({ tessedit_pageseg_mode: MODES[String(options.layout)] });
  const { data } = await worker.recognize(await canvas.convertToBlob({ type: "image/png" }), { rotateAuto: Boolean(options.rotate) });
  signal.throwIfAborted();

  let text = data.text.trim();
  if (!options.breaks) text = text.replace(/-\n(?=\p{Ll})/gu, "").replace(/(?<!\n)\n(?!\n)/g, " ");
  if (!text) return textOutput("", ["No text found"]);
  return textOutput(text, [count(text.split(/\s+/).length, "word"), `${Math.round(data.confidence)}% confident`]);
};
