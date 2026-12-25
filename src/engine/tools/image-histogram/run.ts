import { type FileItem, type RecordRow, type RunTool } from "../../core/contract";
import { formatBytes, sniffFile } from "../../core/files";
import { readRaster } from "../../core/raster";
import { aspect, measure, readHeader, sparkline, summary } from "./info";

const percent = (share: number) => `${share && share < 0.001 ? "under 0.1" : (share * 100).toFixed(1)}%`;

export const run: RunTool = async (inputs, _options, { signal }) => {
  const [file] = inputs.files as FileItem[];
  const picture = await readRaster(file);
  signal.throwIfAborted();
  // The header is near the start, except after a JPEG's large metadata blocks.
  const header = readHeader(new Uint8Array(await file.blob.slice(0, 1024 * 1024).arrayBuffer()));
  const { width, height } = picture;
  const stats = measure(picture.data);
  const rows: RecordRow[] = [];
  const add = (label: string, value: string, note?: string) => rows.push({ label, value, note });
  add("Format", header?.format ?? (await sniffFile(file.blob)).replace("image/", "").toUpperCase(), header?.extra || undefined);
  add("Dimensions", `${width} × ${height} pixels`, `${((width * height) / 1e6).toFixed(2)} megapixels`);
  add("Aspect ratio", aspect(width, height));
  add("File size", formatBytes(file.blob.size), `${((file.blob.size * 8) / (width * height)).toFixed(2)} bits per pixel`);
  if (header?.depth) add("Bit depth", `${header.depth} bits per channel`);
  if (header?.color) add("Channels", header.color);
  add("Colors used", `${stats.more ? "Over " : ""}${stats.colors.toLocaleString("en")}`);
  add("See-through pixels", stats.seeThrough ? percent(stats.seeThrough / stats.pixels) : "None");
  ["Red", "Green", "Blue", "Brightness"].forEach((name, i) => {
    const s = summary(stats.histograms[i]);
    if (!s) return;
    add(`${name} histogram`, sparkline(stats.histograms[i]), "0 to 255");
    add(`${name} values`, `mean ${s.mean.toFixed(1)}, median ${s.median}, spread ${s.spread.toFixed(1)}, range ${s.min} to ${s.max}`);
    if (i === 3) {
      add("Pure black", percent(s.black));
      add("Pure white", percent(s.white));
    }
  });
  return { kind: "record", rows, facts: [`${width} × ${height}`, header?.format ?? "Picture"] };
};
