import { type EngineFile, type FileItem, ToolError, type RunTool } from "../../core/contract";
import { baseName, formatBytes, safeName, sniffFile } from "../../core/files";
import { decodeGif, encodeGif } from "../../core/gif";
import { encodePng } from "../../core/png-write";
import { count } from "../../core/text";
import { packFiles } from "../../core/zip";
import { editGif, selectFrames } from "./edit";

const MAX_BYTES = 100 * 1024 ** 2;

export const run: RunTool = async (inputs, options, { signal, progress }) => {
  const [file] = inputs.files as FileItem[];
  if (file.blob.size > MAX_BYTES) throw new ToolError("too_large", `${file.name} is over 100 MB.`, { fix: "Use a smaller GIF." });
  if ((await sniffFile(file.blob)) !== "image/gif")
    throw new ToolError("unsupported_format", `${file.name} is not a GIF.`, { fix: "Choose a GIF. To make one from pictures, use GIF maker." });
  const gif = decodeGif(new Uint8Array(await file.blob.arrayBuffer()), file.name);
  signal.throwIfAborted();
  const name = safeName(baseName(file.name));
  const from = { width: gif.width, height: gif.height };

  if (options.action === "split") {
    const chosen = selectFrames(gif, Number(options.first), Number(options.last));
    const digits = String(gif.frames.length).length;
    const parts: EngineFile[] = chosen.map((frame, i) => {
      signal.throwIfAborted();
      progress(i / chosen.length, `Frame ${i + 1}`);
      const number = String(Number(options.first) + i).padStart(digits, "0");
      return { name: `${name}-frame-${number}.png`, blob: encodePng(gif.width, gif.height, frame.data), type: "image/png" };
    });
    const total = parts.reduce((sum, part) => sum + part.blob.size, 0);
    return packFiles(parts, `${name}-frames`, [count(parts.length, "frame"), `${gif.width} × ${gif.height}`, formatBytes(total)]);
  }

  progress(0.3, "Editing");
  const edited = editGif(gif, options);
  const blob = new Blob([encodeGif(edited, { signal })], { type: "image/gif" });
  const seconds = edited.frames.reduce((sum, f) => sum + f.delay, 0) / 1000;
  return {
    kind: "file",
    file: { name: `${name}-edited.gif`, blob, type: "image/gif" },
    facts: [
      `${gif.frames.length} to ${count(edited.frames.length, "frame")}`,
      `${edited.width} × ${edited.height}`,
      `${Number(seconds.toFixed(2))} s`,
      `${formatBytes(file.blob.size)} to ${formatBytes(blob.size)}`,
    ],
    image: { from, to: { width: edited.width, height: edited.height } },
  };
};
