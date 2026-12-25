import { ToolError, type FileItem, type RunTool } from "../../core/contract";
import { formatBytes } from "../../core/files";
import { recordOutput } from "../../core/text";

const MB = 1024 ** 2;
const FORMATS = {
  gzip: { label: "Gzip", ending: "gz" },
  deflate: { label: "Deflate (zlib)", ending: "zz" },
  "deflate-raw": { label: "Raw Deflate", ending: "deflate" },
  brotli: { label: "Brotli", ending: "br" },
};
type Format = keyof typeof FORMATS;

const supported = (format: Format, kind: "pack" | "unpack") => {
  try {
    const Stream = kind === "pack" ? CompressionStream : DecompressionStream;
    new Stream(format as CompressionFormat);
    return true;
  } catch {
    return false;
  }
};

async function through(blob: Blob, stream: CompressionStream | DecompressionStream, limit: number, signal: AbortSignal): Promise<Blob> {
  const reader = blob
    .stream()
    .pipeThrough(stream as ReadableWritablePair<Uint8Array, Uint8Array>)
    .getReader();
  const chunks: Uint8Array[] = [];
  let length = 0;
  for (;;) {
    signal.throwIfAborted();
    const { done, value } = await reader.read();
    if (done) break;
    length += value.length;
    if (length > limit) {
      await reader.cancel();
      throw new ToolError("too_large", `The result is over ${formatBytes(limit)}.`, { fix: "Unpack it with a desktop program that you trust." });
    }
    chunks.push(value);
  }
  return new Blob(chunks as Uint8Array<ArrayBuffer>[], { type: "application/octet-stream" });
}

export const run: RunTool = async (inputs, options, { signal, progress }) => {
  const [file] = inputs.files as FileItem[];
  if (file.blob.size > 500 * MB) throw new ToolError("too_large", `${file.name} is over 500 MB.`, { fix: "Use a desktop program." });
  const unsupported = (format: Format) =>
    new ToolError("browser_unsupported", `This browser cannot handle ${FORMATS[format].label}.`, {
      fix: "Use Gzip or Deflate, or a browser with Brotli in its Compression Streams.",
    });

  if (options.action === "compare") {
    const rows: [string, string][] = [["Original", formatBytes(file.blob.size)]];
    for (const [i, format] of (Object.keys(FORMATS) as Format[]).entries()) {
      progress(i / 4, FORMATS[format].label);
      if (!supported(format, "pack")) {
        rows.push([FORMATS[format].label, "This browser cannot make it"]);
        continue;
      }
      const out = await through(file.blob, new CompressionStream(format as CompressionFormat), 600 * MB, signal);
      const change = file.blob.size ? Math.round((1 - out.size / file.blob.size) * 100) : 0;
      rows.push([FORMATS[format].label, `${formatBytes(out.size)} (${change >= 0 ? `${change}% smaller` : `${-change}% larger`})`]);
    }
    return recordOutput(rows, [file.name]);
  }

  const head = new Uint8Array(await file.blob.slice(0, 2).arrayBuffer());
  const gzip = head[0] === 0x1f && head[1] === 0x8b;
  // A zlib stream starts with 0x78 and two bytes that divide by 31.
  const zlib = head[0] === 0x78 && ((head[0] << 8) | head[1]) % 31 === 0;
  const action = options.action === "auto" ? (gzip || /\.(gz|br|zz|deflate)$/i.test(file.name) ? "unpack" : "pack") : String(options.action);

  if (action === "pack") {
    const format = String(options.format) as Format;
    if (!supported(format, "pack")) throw unsupported(format);
    const blob = await through(file.blob, new CompressionStream(format as CompressionFormat), 600 * MB, signal);
    const facts = [FORMATS[format].label, `${formatBytes(file.blob.size)} → ${formatBytes(blob.size)}`];
    if (blob.size >= file.blob.size) facts.push("Not smaller: this content is already packed or very short");
    return { kind: "file", file: { name: `${file.name}.${FORMATS[format].ending}`, blob }, facts };
  }

  const format: Format = gzip
    ? "gzip"
    : /\.br$/i.test(file.name)
      ? "brotli"
      : zlib
        ? "deflate"
        : /\.deflate$/i.test(file.name)
          ? "deflate-raw"
          : (String(options.format) as Format);
  if (!supported(format, "unpack")) throw unsupported(format);
  let blob: Blob;
  try {
    blob = await through(file.blob, new DecompressionStream(format as CompressionFormat), 500 * MB, signal);
  } catch (error) {
    if (error instanceof ToolError || signal.aborted) throw error;
    throw new ToolError("invalid_input", `${file.name} is not complete ${FORMATS[format].label} data.`, {
      fix: "Check the format, or get the file again.",
      details: error instanceof Error ? error.message : undefined,
    });
  }
  const name = file.name.replace(/\.(gz|br|zz|deflate)$/i, "").replace(/\.tgz$/i, ".tar");
  return {
    kind: "file",
    file: { name: name === file.name ? `${name}.out` : name, blob },
    facts: [`Unpacked ${FORMATS[format].label}`, `${formatBytes(file.blob.size)} → ${formatBytes(blob.size)}`],
  };
};
