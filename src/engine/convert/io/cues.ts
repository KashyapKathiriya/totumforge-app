/** Timed lines of text: subtitles and lyrics. */
import { ToolError, type EngineFile } from "../../core/contract";
import type { Cue } from "../hubs";

/** "01:02:03,500", "02:03.5" or "1:02:03.50" in seconds. */
const seconds = (stamp: string) => stamp.replace(",", ".").split(":").reduce((total, part) => total * 60 + Number(part), 0);

const clock = (value: number, separator: string, decimals: number) => {
  const units = 10 ** decimals;
  const total = Math.round(value * units);
  const whole = Math.floor(total / units);
  const pad = (n: number, width = 2) => String(n).padStart(width, "0");
  return `${pad(Math.floor(whole / 3600))}:${pad(Math.floor(whole / 60) % 60)}:${pad(whole % 60)}${separator}${pad(total % units, decimals)}`;
};

const STAMP = String.raw`(?:\d+:)?\d{1,2}:\d{2}[.,]\d{1,3}`;
const TIMING = new RegExp(String.raw`^\s*(${STAMP})\s*(?:-->|,)\s*(${STAMP})`);

/** SRT, VTT and SBV are all blocks of a timing line followed by text. */
function blocks(text: string): Cue[] {
  return text.split(/\n[ \t]*\n/).flatMap((block) => {
    const lines = block.split("\n");
    const at = lines.findIndex((line) => TIMING.test(line));
    if (at < 0) return [];
    const [, start, end] = TIMING.exec(lines[at])!;
    const words = lines
      .slice(at + 1)
      .join("\n")
      .replace(/<[^>]*>|\{\\[^}]*\}/g, "")
      .trim();
    return words ? [{ start: seconds(start), end: seconds(end), text: words }] : [];
  });
}

function ass(text: string): Cue[] {
  let fields: string[] = [];
  return text.split("\n").flatMap((line) => {
    if (/^Format:/.test(line)) fields = line.slice(7).split(",").map((one) => one.trim());
    if (!/^Dialogue:/.test(line) || !fields.includes("Text")) return [];
    const parts = line.slice(9).trim().split(",");
    // The words come last and may hold commas of their own.
    const words = parts.slice(fields.indexOf("Text")).join(",").replace(/\{[^}]*\}/g, "").replace(/\\[Nn]/g, "\n").replace(/\\h/g, " ").trim();
    return words ? [{ start: seconds(parts[fields.indexOf("Start")]), end: seconds(parts[fields.indexOf("End")]), text: words }] : [];
  });
}

function lrc(text: string): Cue[] {
  const starts = text
    .split("\n")
    .flatMap((line) => {
      const stamps = [...line.matchAll(/\[(\d+):(\d\d(?:\.\d+)?)\]/g)];
      const words = line.replace(/\[[^\]]*\]/g, "").trim();
      return stamps.map((stamp) => ({ start: Number(stamp[1]) * 60 + Number(stamp[2]), text: words }));
    })
    .sort((a, b) => a.start - b.start);
  // A line lasts until the next one, and the last for four seconds.
  return starts.map((cue, i) => ({ ...cue, end: starts[i + 1]?.start ?? cue.start + 4 })).filter((cue) => cue.text);
}

export async function read(file: EngineFile, from: string): Promise<Cue[]> {
  const text = (await file.blob.text()).replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  const cues = from === "ass" ? ass(text) : from === "lrc" ? lrc(text) : blocks(text);
  if (!cues.length) throw new ToolError("invalid_input", `${file.name} has no timed lines.`, { fix: `Check that it is a ${from.toUpperCase()} file.` });
  return cues.sort((a, b) => a.start - b.start);
}

export function write(cues: Cue[], to: string): string {
  if (to === "srt") return cues.map((cue, i) => `${i + 1}\n${clock(cue.start, ",", 3)} --> ${clock(cue.end, ",", 3)}\n${cue.text}\n`).join("\n");
  if (to === "vtt") return `WEBVTT\n\n${cues.map((cue) => `${clock(cue.start, ".", 3)} --> ${clock(cue.end, ".", 3)}\n${cue.text}\n`).join("\n")}`;
  if (to === "sbv") return cues.map((cue) => `${clock(cue.start, ".", 3).replace(/^0/, "")},${clock(cue.end, ".", 3).replace(/^0/, "")}\n${cue.text}\n`).join("\n");
  if (to === "lrc")
    return `${cues
      .map((cue) => {
        const total = Math.round(cue.start * 100);
        return `[${String(Math.floor(total / 6000)).padStart(2, "0")}:${((total % 6000) / 100).toFixed(2).padStart(5, "0")}]${cue.text.replace(/\n/g, " ")}`;
      })
      .join("\n")}\n`;
  if (to === "ass")
    return [
      "[Script Info]",
      "ScriptType: v4.00+",
      "",
      "[V4+ Styles]",
      "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
      "Style: Default,Arial,20,&H00FFFFFF,&H000000FF,&H00000000,&H00000000,0,0,0,0,100,100,0,0,1,2,1,2,10,10,10,1",
      "",
      "[Events]",
      "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
      ...cues.map((cue) => `Dialogue: 0,${clock(cue.start, ".", 2).replace(/^0/, "")},${clock(cue.end, ".", 2).replace(/^0/, "")},Default,,0,0,0,,${cue.text.replace(/\n/g, "\\N")}`),
      "",
    ].join("\n");
  return `${cues.map((cue) => cue.text).join("\n")}\n`;
}
