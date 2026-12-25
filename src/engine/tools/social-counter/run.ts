import { ToolError, type RecordRow, type RunTool } from "../../core/contract";
import { count } from "../../core/text";
import { letters, mastodonLength, sms, xLength } from "./measure";

const plain = (text: string) => letters(text).length;
const units = (text: string) => text.length;

interface Limit {
  group: string;
  name: string;
  limit: number;
  length: (text: string) => number;
  /** About how much shows before the reader has to press "more". */
  fold?: number;
  tags?: number;
}
const LIMITS: Limit[] = [
  { group: "short", name: "X post", limit: 280, length: xLength },
  { group: "short", name: "Bluesky post", limit: 300, length: plain },
  { group: "short", name: "Threads post", limit: 500, length: plain },
  { group: "short", name: "Mastodon post", limit: 500, length: mastodonLength },
  { group: "social", name: "Instagram caption", limit: 2200, length: plain, fold: 125, tags: 5 },
  { group: "social", name: "LinkedIn post", limit: 3000, length: units, fold: 210 },
  { group: "social", name: "Facebook post", limit: 63206, length: plain },
  { group: "social", name: "TikTok caption", limit: 4000, length: units },
  { group: "video", name: "YouTube title", limit: 100, length: units },
  { group: "video", name: "YouTube description", limit: 5000, length: units, fold: 150 },
];

export const run: RunTool = (inputs, options) => {
  const text = String(inputs.text ?? "").replace(/\r\n?/g, "\n");
  if (!text.trim()) throw new ToolError("invalid_input", "There is no text.", { fix: "Type or paste your post." });
  if (text.length > 100_000) throw new ToolError("too_large", "The text is over 100,000 characters.", { fix: "Count one post at a time." });
  const tags = (text.match(/(^|\s)#[\p{L}\p{N}_]+/gu) ?? []).length;
  const breaks = text.split("\n").length - 1;
  const rows: RecordRow[] = LIMITS.filter(({ group }) => options.show === "all" || options.show === group).map((limit) => {
    const used = limit.length(text);
    const left = limit.limit - used;
    const tooMany = limit.tags !== undefined && tags > limit.tags;
    const note = left < 0 ? `${(-left).toLocaleString("en")} over` : tooMany ? `over ${limit.tags} hashtags` : `${left.toLocaleString("en")} left`;
    return {
      label: limit.name,
      value: `${used.toLocaleString("en")} / ${limit.limit.toLocaleString("en")}`,
      note,
      tone: left < 0 || tooMany ? "bad" : "good",
    };
  });
  if (options.show === "all" || options.show === "short") {
    const message = sms(text);
    rows.push({
      label: "Text message (SMS)",
      value: `${message.units.toLocaleString("en")} in ${count(message.parts, "message")}`,
      note: message.plain ? "standard letters" : "special letters: 70 each",
    });
  }
  // What a reader sees first, with the line breaks shown as they fall.
  if (options.preview) {
    for (const limit of LIMITS) {
      if (!limit.fold || (options.show !== "all" && options.show !== limit.group)) continue;
      const all = letters(text);
      const shown = all.slice(0, limit.fold).join("").split("\n").slice(0, 3).join("\n");
      rows.push({ label: `${limit.name}, first view`, value: shown.length < text.length ? `${shown.trimEnd()}… more` : shown, note: "about" });
    }
  }
  return { kind: "record", rows, facts: [count(plain(text), "character"), count(breaks, "line break"), count(tags, "hashtag")] };
};
