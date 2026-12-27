import { ToolError, type RunTool } from "../../core/contract";
import { count, textOutput } from "../../core/text";

const MONTH = "(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*";
const PATTERNS: Record<string, RegExp> = {
  email: /[\p{L}\p{N}._%+-]+@[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)*\.\p{L}{2,}/gu,
  url: /\bhttps?:\/\/[^\s<>"'`]+/gi,
  number: /(?<![\p{L}\p{N}.])-?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?/gu,
  date: new RegExp(`\\b(?:\\d{4}-\\d{2}-\\d{2}|\\d{1,2}[/.]\\d{1,2}[/.]\\d{2,4}|\\d{1,2} ${MONTH} \\d{4}|${MONTH} \\d{1,2}, \\d{4})(?!\\d)`, "g"),
  hashtag: /(?<![\p{L}\p{N}&/])#[\p{L}\p{M}\p{N}_]*\p{L}[\p{L}\p{M}\p{N}_]*/gu,
};

/** Drops marks that belong to the sentence, but keeps a bracket that the address itself opened, as in /wiki/Foo_(bar). */
function trimLink(link: string): string {
  const amount = (text: string, mark: string) => text.split(mark).length;
  for (;;) {
    const last = link.at(-1)!;
    const at = ")]}".indexOf(last);
    if (at < 0 ? !/[.,;:!?]/.test(last) : amount(link, last) <= amount(link, "([{"[at])) return link;
    link = link.slice(0, -1);
  }
}

export const run: RunTool = (inputs, options) => {
  const text = String(inputs.text ?? "");
  let pattern = PATTERNS[String(options.kind)];
  if (options.kind === "custom") {
    if (!options.pattern) return textOutput("", ["Type a pattern"]);
    try {
      pattern = new RegExp(String(options.pattern), "gmu");
    } catch (error) {
      const details = error instanceof Error ? error.message : String(error);
      throw new ToolError("invalid_input", "This pattern is not valid.", { fix: "Put \\ before a character that should stand for itself.", details });
    }
  }
  let found = [...text.matchAll(pattern)].map(([match]) => match).filter(Boolean);
  // A link at the end of a sentence does not take the full stop or bracket with it.
  if (options.kind === "url") found = found.map(trimLink);
  const all = found.length;
  if (options.unique) found = [...new Set(found)];
  if (options.sort) found.sort(new Intl.Collator("en", { numeric: true }).compare);
  const facts = [found.length ? `${found.length.toLocaleString("en")} found` : "Nothing found"];
  if (all > found.length) facts.push(count(all - found.length, "repeat") + " left out");
  return textOutput(found.join("\n"), facts);
};
