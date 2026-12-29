/** Structured data: objects and lists. */
import { ToolError, type EngineFile } from "../../core/contract";
import { read as readText, type Format as TextFormat } from "../../core/data/read";
import type { Value } from "../../core/data/value";
import { write as writeText } from "../../core/data/write";
import type { Settings } from "../hubs";

const MOST_BYTES = 5 * 1024 * 1024;

export async function read(file: EngineFile, from: string, settings: Settings): Promise<Value> {
  if (file.blob.size > MOST_BYTES) throw new ToolError("too_large", `${file.name} is over 5 MB.`, { fix: "Convert a smaller part of it." });
  const text = (await file.blob.text()).replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  if (!text.trim()) throw new ToolError("invalid_input", `${file.name} is empty.`, { fix: "Add a file with data in it." });
  if (from === "ndjson")
    return text
      .split("\n")
      .filter((line) => line.trim())
      .map((line) => readText(line, "json", { types: true }, settings.notes));
  return readText(text, from as TextFormat, { types: true }, settings.notes);
}

export function write(value: Value, to: string, settings: Settings): string {
  if (to === "ndjson") return `${(Array.isArray(value) ? value : [value]).map((item) => JSON.stringify(item)).join("\n")}\n`;
  return `${writeText(value, to as TextFormat, 2, settings.notes).trimEnd()}\n`;
}
