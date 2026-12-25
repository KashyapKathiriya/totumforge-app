/** Times and lines from SRT or WebVTT text, for drawing on a video. */
export interface Cue {
  from: number;
  to: number;
  text: string;
}
const TIME = /(?:(\d+):)?(\d{1,2}):(\d{2})[,.](\d{1,3})/;
const seconds = (m: RegExpExecArray) => Number(m[1] ?? 0) * 3600 + Number(m[2]) * 60 + Number(m[3]) + Number(m[4].padEnd(3, "0")) / 1000;

export function parseCues(source: string): Cue[] {
  const cues: Cue[] = [];
  for (const block of source
    .replace(/^\uFEFF/, "")
    .replace(/\r\n?/g, "\n")
    .split(/\n[ \t]*\n/)) {
    const lines = block.split("\n");
    const at = lines.findIndex((line) => line.includes("-->"));
    if (at < 0 || lines[0].startsWith("NOTE")) continue;
    const [a, b] = lines[at].split("-->").map((part) => TIME.exec(part));
    const text = lines
      .slice(at + 1)
      .join("\n")
      .replace(/<[^>]*>|\{\\[^}]*\}/g, "")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&nbsp;/g, " ")
      .replace(/&amp;/g, "&")
      .trim();
    if (a && b && text) cues.push({ from: seconds(a), to: seconds(b), text });
  }
  return cues.sort((a, b) => a.from - b.from);
}
