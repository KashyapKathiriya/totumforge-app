import { ToolError, type RunTool } from "../../core/contract";
import { isEngineFile } from "../../core/files";
import { parseJson } from "../../core/json";
import { count, textOutput } from "../../core/text";
import { sanitize } from "./sanitize";

const MAX = 50 * 1024 * 1024;
const MAX_ENTRIES = 10_000;

export interface HarEntry {
  method: string;
  url: string;
  status: number;
  type: string;
  size: number;
  /** Milliseconds after the first request. */
  start: number;
  time: number;
  timings: [string, number][];
  requestHeaders: [string, string][];
  responseHeaders: [string, string][];
}

type Node = Record<string, unknown>;
const object = (value: unknown): Node => (value && typeof value === "object" ? (value as Node) : {});
const number = (value: unknown) => (typeof value === "number" && Number.isFinite(value) && value > 0 ? value : 0);
const headers = (value: unknown): [string, string][] =>
  Array.isArray(value) ? value.map((h) => [String(object(h).name), String(object(h).value)]) : [];

function kind(mime: string, resource: unknown): string {
  if (resource === "xhr" || resource === "fetch") return "data";
  if (/html/.test(mime)) return "page";
  if (/javascript|ecmascript/.test(mime)) return "script";
  if (/css/.test(mime)) return "style";
  if (/^image\//.test(mime)) return "image";
  if (/font/.test(mime)) return "font";
  if (/json|xml/.test(mime)) return "data";
  return "other";
}

export const run: RunTool = async (inputs) => {
  const input = inputs.har;
  const tooLarge = () => new ToolError("too_large", "This log is over 50 MB.", { fix: "Record a shorter session." });
  if (isEngineFile(input) && input.blob.size > MAX) throw tooLarge();
  const source = isEngineFile(input) ? await input.blob.text() : String(input ?? "");
  if (source.length > MAX) throw tooLarge();
  if (!source.trim())
    throw new ToolError("invalid_input", "There is no log to read.", { fix: "Open a .har file saved from the browser's network panel." });
  const har = parseJson(source);
  const entries = object(object(har).log).entries;
  if (!Array.isArray(entries))
    throw new ToolError("invalid_input", "This is not a HAR file.", { fix: "Save one from the Network panel of the browser's developer tools." });
  if (entries.length > MAX_ENTRIES) throw new ToolError("too_large", "This log has over 10,000 requests.", { fix: "Record a shorter session." });

  if (inputs.action === "clean") {
    const clean = sanitize(har, inputs.bodies !== "keep");
    return textOutput(
      JSON.stringify(clean, null, 2),
      [count(entries.length, "request"), inputs.bodies === "keep" ? "Bodies kept" : "Bodies removed"],
      "json",
    );
  }

  const starts = entries.map((e) => Date.parse(String(object(e).startedDateTime)));
  const first = starts.reduce((least, t) => (Number.isFinite(t) && t < least ? t : least), Infinity);
  const list: HarEntry[] = entries.map((raw, i) => {
    const entry = object(raw);
    const request = object(entry.request);
    const response = object(entry.response);
    const content = object(response.content);
    return {
      method: String(request.method ?? ""),
      url: String(request.url ?? ""),
      status: number(response.status),
      type: kind(String(content.mimeType ?? ""), entry._resourceType),
      size: number(response._transferSize) || number(response.bodySize) + number(response.headersSize) || number(content.size),
      start: Number.isFinite(starts[i]) ? starts[i] - first : 0,
      time: number(entry.time),
      // "ssl" is part of "connect", so it is not counted twice.
      timings: ["blocked", "dns", "connect", "send", "wait", "receive"].map((name) => [name, number(object(entry.timings)[name])]),
      requestHeaders: headers(request.headers),
      responseHeaders: headers(response.headers),
    };
  });
  list.sort((a, b) => a.start - b.start);
  return textOutput(JSON.stringify(list), [count(list.length, "request")], "json");
};
