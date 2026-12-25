import { ToolError, type OptionValues, type RunTool } from "../../core/contract";
import { count, textOutput } from "../../core/text";

interface Cue {
  from: number;
  to: number;
  id: string;
  settings: string;
  lines: string[];
  /** Line of the input where the time stands, from 1. */
  at: number;
}

const MAX = 2_000_000;
const STAMP = /^(?:(\d+):)?([0-5]?\d):([0-5]\d)[,.](\d{1,3})$/;

/** Milliseconds from "01:02:03,500", "02:03.5" or plain seconds. Null when it is none of these. */
function time(text: string, plain = false): number | null {
  const m = STAMP.exec(text.trim());
  if (m) return Number(m[1] ?? 0) * 3_600_000 + Number(m[2]) * 60_000 + Number(m[3]) * 1000 + Number(m[4].padEnd(3, "0"));
  return plain && /^[+-]?(\d+([.,]\d*)?|[.,]\d+)$/.test(text.trim()) ? Math.round(Number(text.trim().replace(",", ".")) * 1000) : null;
}

const stamp = (ms: number, mark: string) => {
  const two = (n: number) => String(n).padStart(2, "0");
  return `${two(Math.floor(ms / 3_600_000))}:${two(Math.floor(ms / 60_000) % 60)}:${two(Math.floor(ms / 1000) % 60)}${mark}${String(ms % 1000).padStart(3, "0")}`;
};

function parse(source: string) {
  const rows = source
    .replace(/^\uFEFF/, "")
    .replace(/\r\n?/g, "\n")
    .split("\n");
  const vtt = /^WEBVTT([ \t]|$)/.test(rows[0]);
  const cues: Cue[] = [];
  /** STYLE, REGION and NOTE blocks of WebVTT, kept for WebVTT output. */
  const blocks: string[] = [];
  let header = "WEBVTT";
  for (let start = 0; start < rows.length;) {
    if (!rows[start].trim()) {
      start++;
      continue;
    }
    let end = start;
    while (end < rows.length && rows[end].trim()) end++;
    const block = rows.slice(start, end);
    const first = start;
    start = end;
    if (vtt && first === 0) {
      header = block.join("\n");
      continue;
    }
    if (vtt && /^(NOTE|STYLE|REGION)\b/.test(block[0])) {
      blocks.push(block.join("\n"));
      continue;
    }
    const arrow = block.findIndex((row) => row.includes("-->"));
    if (arrow < 0) {
      // A blank line inside a subtitle leaves the rest of it on its own.
      const last = cues.at(-1);
      if (last && !vtt && !/^\d+$/.test(block.join("").trim())) {
        last.lines.push(...block);
        continue;
      }
      throw new ToolError("invalid_input", "A block has no time line.", {
        fix: "Each subtitle needs a line such as 00:00:01,000 --> 00:00:03,000.",
        at: { line: first + 1, column: 1 },
      });
    }
    // Without a blank line between them, two subtitles run together.
    const times = block.flatMap((row, i) => (row.includes("-->") ? [i] : []));
    times.forEach((i, n) => {
      const [left, right = ""] = block[i].split("-->");
      const [to, ...settings] = right.trim().split(/\s+/);
      const a = time(left);
      const b = time(to ?? "");
      if (a === null || b === null)
        throw new ToolError("invalid_input", "A time line cannot be read.", {
          fix: "Write times as 00:00:01,000 (SRT) or 00:00:01.000 (WebVTT), with --> between them.",
          at: { line: first + i + 1, column: 1 },
        });
      const stop = n + 1 < times.length ? times[n + 1] - (/^\d+$/.test(block[times[n + 1] - 1].trim()) ? 1 : 0) : block.length;
      cues.push({
        from: a,
        to: b,
        id: i > 0 && n === 0 ? block[i - 1].trim() : "",
        settings: settings.join(" "),
        lines: block.slice(i + 1, stop),
        at: first + i + 1,
      });
    });
  }
  if (!cues.length) throw new ToolError("invalid_input", "No subtitles were found.", { fix: "Paste the text of an SRT or WebVTT file." });
  return { vtt, cues, blocks, header };
}

/** The words as read, without formatting codes. */
const plain = (line: string) => line.replace(/<[^>]*>|\{\\[^}]*\}/g, "").replace(/&(amp|lt|gt|nbsp);/g, " ");

const toSrtLine = (line: string) =>
  line
    .replace(/<\/?(?!\/?[ibu]>)[^>]*>/g, "")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, "\u00a0")
    .replace(/&[lr]rm;/g, "")
    .replace(/&amp;/g, "&");
const toVttLine = (line: string) =>
  line
    .replace(/\{\\[^}]*\}/g, "")
    .replace(/<\/?font[^>]*>/gi, "")
    .replace(/&/g, "&amp;")
    .replace(/<(?!\/?[ibu]>)/g, "&lt;")
    .replace(/-->/g, "--&gt;");

function problems(cues: Cue[], cps: number, width: number): string[] {
  const found: string[] = [];
  let latest = 0;
  let previous = 0;
  cues.forEach((cue, i) => {
    const say = (what: string) => found.push(`${i + 1} at ${stamp(cue.from, ",")}: ${what}`);
    const length = cue.to - cue.from;
    const text = cue.lines.map(plain);
    const characters = text.join("").length;
    if (length <= 0) say("ends before or when it starts");
    if (cue.from < previous) say("starts before the one above it");
    else if (cue.from < latest) say(`overlaps an earlier subtitle by ${((latest - cue.from) / 1000).toFixed(3)} s`);
    if (!text.join("").trim()) say("has no text");
    else if (length > 0 && length < 700) say(`is on screen for only ${(length / 1000).toFixed(3)} s`);
    else if (length > 7000) say(`stays on screen for ${(length / 1000).toFixed(1)} s`);
    if (length > 0 && characters / (length / 1000) > cps) say(`needs ${Math.round(characters / (length / 1000))} characters a second`);
    if (text.length > 2) say(`has ${text.length} lines`);
    const long = Math.max(0, ...text.map((line) => [...line].length));
    if (long > width) say(`has a line of ${long} characters`);
    previous = cue.from;
    latest = Math.max(latest, cue.to);
  });
  return found;
}

function retime(cues: Cue[], options: OptionValues): Cue[] {
  const read = (id: string, label: string) => {
    const text = String(options[id]).trim();
    if (!text) return null;
    const value = time(text, true);
    if (value === null)
      throw new ToolError("invalid_input", `"${label}" is not a time.`, { fix: "Type seconds such as -2.5, or a time such as 00:01:02,500." });
    return value;
  };
  const [was, is] = String(options.rate).split(">").map(Number);
  const scale = is ? was / is : 1;
  let out = cues.map((c) => ({ ...c, from: Math.round(c.from * scale), to: Math.round(c.to * scale) }));
  const first = read("first", "First subtitle starts at");
  const last = read("last", "Last subtitle starts at");
  if (first !== null || last !== null) {
    const a = Math.min(...out.map((c) => c.from));
    const b = Math.max(...out.map((c) => c.from));
    const newA = first ?? a;
    let factor = 1;
    if (last !== null) {
      if (b === a || last <= newA)
        throw new ToolError("invalid_input", "The last start must come after the first.", {
          fix: "Give two different times, from two different subtitles.",
        });
      factor = (last - newA) / (b - a);
    }
    const move = (t: number) => Math.round(newA + (t - a) * factor);
    out = out.map((c) => ({ ...c, from: move(c.from), to: move(c.to) }));
  }
  const shift = read("shift", "Shift by") ?? 0;
  return out.map((c) => ({ ...c, from: c.from + shift, to: c.to + shift }));
}

export const run: RunTool = (inputs, options) => {
  const source = String(inputs.subtitles ?? "");
  if (!source.trim()) throw new ToolError("invalid_input", "There are no subtitles yet.", { fix: "Paste the text of an SRT or WebVTT file." });
  if (source.length > MAX) throw new ToolError("too_large", "These subtitles are over 2 million characters.", { fix: "Split the file into parts." });
  const { vtt, cues, blocks, header } = parse(source);
  const timed = retime(cues, options);
  // Subtitles that end before the video begins are gone. Ones that straddle the start begin at zero.
  const kept = timed.filter((c) => c.to > 0 || c.from >= 0).map((c) => ({ ...c, from: Math.max(0, c.from), to: Math.max(0, c.to) }));
  const dropped = timed.length - kept.length;
  if (options.sort) kept.sort((a, b) => a.from - b.from || a.to - b.to);
  const found = problems(kept, Number(options.cps), Number(options.width));
  const facts = [count(kept.length, "subtitle"), found.length ? count(found.length, "problem") : "No problems found"];
  if (dropped) facts.push(`${dropped} before 0:00 removed`);
  if (options.show === "report") return textOutput(found.length ? found.join("\n") : "No problems found.", facts);

  const format = options.format === "same" ? (vtt ? "vtt" : "srt") : options.format;
  if (format === "srt") {
    const text = kept.map(
      (c, i) => `${i + 1}\n${stamp(c.from, ",")} --> ${stamp(c.to, ",")}\n${(vtt ? c.lines.map(toSrtLine) : c.lines).join("\n")}`,
    );
    return textOutput(`${text.join("\n\n")}\n`, [...facts, "SRT"]);
  }
  const text = kept.map((c) => {
    const id = vtt && c.id ? `${c.id}\n` : "";
    const settings = vtt && c.settings ? ` ${c.settings}` : "";
    return `${id}${stamp(c.from, ".")} --> ${stamp(c.to, ".")}${settings}\n${(vtt ? c.lines : c.lines.map(toVttLine)).join("\n")}`;
  });
  return textOutput(`${[header, ...blocks, ...text].join("\n\n")}\n`, [...facts, "WebVTT"]);
};
