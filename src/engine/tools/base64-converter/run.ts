import { ToolError, type RunTool } from "../../core/contract";
import { decodeBase64, encodeBase64, readUtf8 } from "../../core/base64";
import { extensionFor, formatBytes, isEngineFile, sniffBytes, sniffFile } from "../../core/files";
import { byteLength, count, textOutput } from "../../core/text";

const LIMIT = 50 * 1024 * 1024;

export const run: RunTool = async ({ text: input }, options) => {
  const file = isEngineFile(input) ? input : null;
  if (file && file.blob.size > LIMIT)
    throw new ToolError("too_large", `${file.name} is ${formatBytes(file.blob.size)}.`, { fix: "Use a file up to 50 MB." });

  if (options.mode === "decode") {
    const source = (file ? await file.blob.text() : String(input)).trim();
    const data = /^data:([^;,]*)[^,]*?(;base64)?,([\s\S]*)$/i.exec(source);
    if (data && !data[2]) {
      try {
        return textOutput(decodeURIComponent(data[3]), ["Data URL without Base64"]);
      } catch {
        throw new ToolError("invalid_input", "A % in this data URL is not followed by a UTF-8 code.", { fix: "Write a plain % as %25." });
      }
    }
    let bytes: Uint8Array<ArrayBuffer>;
    try {
      bytes = decodeBase64(data ? data[3] : source);
    } catch {
      throw new ToolError("invalid_input", "This is not Base64.", {
        fix: "Check that the whole value was copied, or switch to Encode.",
      });
    }
    const known = sniffBytes(bytes);
    const readable = known ? null : readUtf8(bytes);
    if (readable !== null) return textOutput(readable, [count(byteLength(readable), "byte")]);
    const type = known || data?.[1] || "application/octet-stream";
    const name = `decoded.${extensionFor(type)}`;
    return { kind: "file", file: { name, blob: new Blob([bytes], { type }), type }, facts: [formatBytes(bytes.length)] };
  }

  const bytes = file ? new Uint8Array(await file.blob.arrayBuffer()) : new TextEncoder().encode(String(input));
  let output = encodeBase64(bytes);
  if (options.alphabet === "url") output = output.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  if (options.alphabet === "data") {
    const type = file ? await sniffFile(file.blob) : "text/plain;charset=utf-8";
    output = `data:${type};base64,${output}`;
  } else if (options.wrap) output = output.replace(/.{76}(?=.)/g, "$&\n");
  return textOutput(output, [count(output.length, "character")]);
};
