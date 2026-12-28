/** Text recognition, shared by the tools that read pictures. Its files are copied by scripts/copy-assets.mjs and served by the app. */
import Tesseract from "tesseract.js";
import { ToolError } from "./contract";

const ASSETS = "/vendor/tesseract";

// Loading takes seconds, so the recognizer stays ready while this worker lives.
let recognizer: Promise<Tesseract.Worker> | null = null;
let language = "";
let report: (message: Tesseract.LoggerMessage) => void = () => {};

/** A recognizer for one language, or several joined with "+". */
export async function recognizerFor(wanted: string, logger: (message: Tesseract.LoggerMessage) => void): Promise<Tesseract.Worker> {
  report = logger;
  const origin = self.location.origin;
  const failed = (error: unknown) => {
    recognizer = null;
    throw new ToolError("asset_unavailable", "The text recognition files could not be loaded.", {
      fix: "Check your connection to this app and try again.",
      details: error instanceof Error ? error.message : String(error),
    });
  };
  if (!recognizer) {
    language = wanted;
    recognizer = Tesseract.createWorker(wanted, Tesseract.OEM.LSTM_ONLY, {
      workerPath: `${origin}${ASSETS}/worker.min.js`,
      corePath: `${origin}${ASSETS}/core`,
      langPath: `${origin}${ASSETS}/lang`,
      workerBlobURL: false,
      logger: (message) => report(message),
      errorHandler: () => {},
    }).catch(failed);
  } else if (language !== wanted) {
    language = wanted;
    recognizer = recognizer.then((worker) => worker.reinitialize(wanted, Tesseract.OEM.LSTM_ONLY).then(() => worker)).catch(failed);
  }
  return recognizer;
}
