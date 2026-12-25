import { type FileItem, type RunTool } from "../../core/contract";
import { baseName, formatBytes, safeName } from "../../core/files";
import { openImage } from "../../core/image";
import { readRaster } from "../../core/raster";
import { count } from "../../core/text";
import { traceSvg } from "./trace";

export const run: RunTool = async (inputs, options, { signal, progress }) => {
  const [file] = inputs.files as FileItem[];
  const original = await openImage(file);
  const from = { width: original.width, height: original.height };
  original.close();
  const detail = Number(options.detail);
  // Less detail means tracing a smaller copy and dropping larger specks.
  const picture = await readRaster(file, 200 + detail * 160);
  signal.throwIfAborted();
  progress(0.3, "Tracing");
  const { svg, colors } = traceSvg(
    picture.data,
    picture.width,
    picture.height,
    {
      mode: options.mode === "bw" ? "bw" : "color",
      colors: Number(options.colors),
      smallest: (11 - detail) ** 2,
      smoothing: Number(options.smoothing),
      threshold: Number(options.threshold),
    },
    from.width / picture.width,
  );
  const blob = new Blob([svg], { type: "image/svg+xml" });
  return {
    kind: "file",
    file: { name: `${safeName(baseName(file.name))}.svg`, blob, type: "image/svg+xml" },
    facts: [count(colors, "color"), `${from.width} × ${from.height}`, formatBytes(blob.size)],
    image: { from, to: from },
  };
};
