import { ToolError, type FileItem, type RunTool } from "../../core/contract";
import { count, textOutput } from "../../core/text";
import { LEVELS, levelOf, timeOf, type Level } from "./logs";

export const PAGE = 500;
const MOST = 1024 ** 3;
const LONGEST = 2000;

export interface LogPage {
  rows: { line: number; level: Level; time: number | null; text: string }[];
  matched: number;
  total: number;
  counts: Record<Level, number>;
  first: number | null;
  last: number | null;
}

/** Lines of a blob, read in pieces so that a large file never sits in memory whole. */
export async function* lines(blob: Blob) {
  const reader = blob
    .stream()
    .pipeThrough(new TextDecoderStream() as unknown as ReadableWritablePair<string, Uint8Array>)
    .getReader();
  let rest = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    const parts = (rest + value).split("\n");
    // A file without line breaks must not grow one line without end.
    rest = parts.pop()!.slice(0, 1_000_000);
    yield parts;
  }
  if (rest) yield [rest];
}

const when = (value: string, what: string) => {
  if (!value.trim()) return null;
  const time = timeOf(value.trim()) ?? timeOf(`${value.trim()} 00:00`);
  if (time === null) throw new ToolError("invalid_input", `The ${what} time is not understood.`, { fix: "Write it like 2026-03-14 09:30." });
  return time;
};

export const run: RunTool = async (inputs, options, { signal, progress }) => {
  const [file] = (inputs.files ?? []) as FileItem[];
  if (!file) throw new ToolError("invalid_input", "There is no file yet.", { fix: "Add a log file." });
  if (file.blob.size > MOST) throw new ToolError("too_large", `${file.name} is over 1 GB.`, { fix: "Split it first with Split and join file." });
  if (new Uint8Array(await file.blob.slice(0, 4096).arrayBuffer()).includes(0))
    throw new ToolError("unsupported_format", `${file.name} is not a text file.`, { fix: "Unpack it first if it is compressed." });
  const search = String(options.search);
  let matches = (line: string) => !search || line.toLowerCase().includes(search.toLowerCase());
  if (search && options.regex) {
    let pattern: RegExp;
    try {
      pattern = new RegExp(search.slice(0, 500), "i");
    } catch {
      throw new ToolError("invalid_input", "The regular expression has a mistake.", { fix: "Check its brackets and backslashes." });
    }
    matches = (line) => pattern.test(line.slice(0, LONGEST * 5));
  }
  const wanted = new Set(
    String(options.levels)
      .split(",")
      .map((l) => l.trim())
      .filter(Boolean),
  );
  const [from, to] = [when(String(options.from), "from"), when(String(options.to), "to")];
  const skip = Number(options.page) * PAGE;

  const result: LogPage = { rows: [], matched: 0, total: 0, counts: { error: 0, warn: 0, info: 0, debug: 0, other: 0 }, first: null, last: null };
  // A line without its own level or time, such as a stack trace, belongs to the line above it.
  let level: Level = "other";
  let time: number | null = null;
  let read = 0;
  const latest = file.blob instanceof File ? file.blob.lastModified : Date.now();
  for await (const batch of lines(file.blob)) {
    signal.throwIfAborted();
    for (const raw of batch) {
      const line = raw.endsWith("\r") ? raw.slice(0, -1) : raw;
      result.total++;
      read += line.length + 1;
      const ownTime = timeOf(line, latest);
      const own = levelOf(line);
      if (ownTime !== null) {
        time = ownTime;
        level = own ?? "other";
        result.first = result.first === null ? time : Math.min(result.first, time);
        result.last = result.last === null ? time : Math.max(result.last, time);
      } else if (own) level = own;
      else if (!/^(\s|Caused by:|Traceback)/.test(line)) level = "other";
      result.counts[level]++;
      if (wanted.size && !wanted.has(level)) continue;
      if ((from !== null && (time === null || time < from)) || (to !== null && (time === null || time > to))) continue;
      if (!matches(line)) continue;
      if (result.matched >= skip && result.rows.length < PAGE)
        result.rows.push({ line: result.total, level, time, text: line.length > LONGEST ? `${line.slice(0, LONGEST)}…` : line });
      result.matched++;
    }
    progress(Math.min(0.99, read / file.blob.size), "Reading");
  }
  return textOutput(JSON.stringify(result), [count(result.matched, "line"), `of ${result.total.toLocaleString("en")}`], "json");
};

export { LEVELS };
