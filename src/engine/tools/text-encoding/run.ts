import { ToolError, type FileItem, type RunTool } from "../../core/contract";
import { baseName, formatBytes, safeName } from "../../core/files";
import { count } from "../../core/text";
import { decode, detect, encode } from "./codec";

const MAX = 50 * 1024 ** 2;
const ENDINGS: Record<string, string> = { lf: "\n", crlf: "\r\n", cr: "\r" };

export const run: RunTool = async (inputs, options) => {
  const [file] = inputs.files as FileItem[];
  if (file.blob.size > MAX) throw new ToolError("too_large", `${file.name} is over 50 MB.`, { fix: "Split it into smaller files." });
  const bytes = new Uint8Array(await file.blob.arrayBuffer());
  const guess = detect(bytes);
  const from = options.from === "auto" ? guess.encoding : String(options.from);
  let text = decode(bytes, from);
  if (text.includes("\0"))
    throw new ToolError("unsupported_format", `${file.name} does not look like text.`, { fix: "Choose a text file, or set From by hand." });
  if (options.endings !== "keep") text = text.replace(/\r\n?|\n/g, ENDINGS[String(options.endings)]);
  const { bytes: out, lost } = encode(text, String(options.to));

  const facts = [`From ${from}${options.from === "auto" && !guess.sure ? " (a guess)" : ""} to ${options.to}`, formatBytes(out.length)];
  if (lost) facts.push(`${count(lost, "character")} became ?`);
  const dot = file.name.lastIndexOf(".");
  const extension = dot > 0 ? file.name.slice(dot) : ".txt";
  const type = "text/plain";
  return { kind: "file", file: { name: `${safeName(baseName(file.name))}-${options.to}${extension}`, blob: new Blob([out], { type }), type }, facts };
};
