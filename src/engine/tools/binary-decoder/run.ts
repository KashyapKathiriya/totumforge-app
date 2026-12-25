import { decodeBase64 } from "../../core/base64";
import { ToolError, type EngineFile, type RunTool } from "../../core/contract";
import { isEngineFile } from "../../core/files";
import { byteLength, count, textOutput } from "../../core/text";
import { decodeMsgpack } from "./msgpack";
import { decodeRaw, decodeWith, parseProto } from "./protobuf";

const MAX = 2 * 1024 * 1024;
const bad = (message: string, fix: string) => new ToolError("invalid_input", message, { fix });

function fromText(text: string, encoding: string): Uint8Array {
  const clean = text.trim();
  // Hex may be written as 0a 1b, 0a:1b, 0x0a, 0x1b or \x0a.
  const hexed = clean.replace(/0x|\\x/gi, "").replace(/[\s:,]/g, "");
  const isHex = hexed.length > 0 && hexed.length % 2 === 0 && /^[\da-f]+$/i.test(hexed);
  if (encoding === "hex" || (encoding === "auto" && isHex)) {
    if (!isHex) throw bad("This is not hexadecimal.", "Use pairs of 0 to 9 and a to f.");
    return Uint8Array.from({ length: hexed.length / 2 }, (_, i) => parseInt(hexed.slice(i * 2, i * 2 + 2), 16));
  }
  const b64 = clean.replace(/\s/g, "").replace(/-/g, "+").replace(/_/g, "/");
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(b64) || b64.replace(/=+$/, "").length % 4 === 1)
    throw bad("This is neither hexadecimal nor Base64.", "Paste the bytes as hex or Base64, or drop the file.");
  return decodeBase64(b64);
}

export const run: RunTool = async (inputs, options) => {
  const input = inputs.data;
  let bytes: Uint8Array;
  if (isEngineFile(input)) {
    if ((input as EngineFile).blob.size > MAX) throw new ToolError("too_large", "The file is over 2 MB.", { fix: "Decode a smaller part." });
    bytes = new Uint8Array(await input.blob.arrayBuffer());
  } else {
    const text = String(input ?? "");
    if (byteLength(text) > MAX * 3) throw new ToolError("too_large", "This is over 2 MB of data.", { fix: "Decode a smaller part." });
    if (!text.trim()) throw bad("There is no data to decode.", "Paste hex or Base64, or drop a file.");
    bytes = fromText(text, String(options.encoding));
  }
  if (!bytes.length) throw bad("The data is empty.", "Choose a file with content.");

  const source = String(inputs.schema ?? "");
  let format = String(options.format);
  if (format === "auto") {
    // A MessagePack message is nearly always one map or array, which starts with one of these bytes.
    const first = bytes[0];
    const container = (first >= 0x80 && first <= 0x9f) || (first >= 0xdc && first <= 0xdf);
    format = "protobuf";
    if (!source.trim() && container) {
      try {
        if (decodeMsgpack(bytes).length === 1) format = "msgpack";
      } catch {}
    }
  }

  let value: unknown;
  const facts = [count(bytes.length, "byte")];
  if (format === "msgpack") {
    const values = decodeMsgpack(bytes);
    value = values.length === 1 ? values[0] : values;
    facts.unshift("MessagePack");
    if (values.length > 1) facts.push(`${values.length} values in a row`);
  } else if (source.trim()) {
    if (source.length > 200_000) throw new ToolError("too_large", "The schema is too long.", { fix: "Keep only the messages you need." });
    const schema = parseProto(source);
    const wanted = String(options.message).trim() || schema.order[0];
    const name = schema.messages.has(wanted) ? wanted : schema.order.find((n) => n.endsWith(`.${wanted}`));
    if (!name) throw bad(`The schema has no message called ${wanted}.`, `Use one of: ${schema.order.slice(0, 8).join(", ")}.`);
    value = decodeWith(schema, name, bytes);
    facts.unshift("Protobuf", `as ${name}`);
  } else {
    value = decodeRaw(bytes);
    facts.unshift("Protobuf without a schema", "names and some types are guesses");
  }
  const json = JSON.stringify(value, (_, v) => (typeof v === "number" && !Number.isFinite(v) ? String(v) : v), 2);
  if (json.length > 8_000_000) throw new ToolError("too_large", "The result is too long to show.", { fix: "Decode a smaller part." });
  return textOutput(json, facts, "json");
};
