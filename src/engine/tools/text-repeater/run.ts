import { ToolError, type RunTool } from "../../core/contract";
import { count, textOutput } from "../../core/text";

const MOST_CHARACTERS = 2_000_000;
const MOST_LINES = 100_000;
const ESCAPES: Record<string, string> = { n: "\n", t: "\t", "\\": "\\" };

const huge = () => new ToolError("too_large", "The result would be too long.", { fix: "Repeat fewer times or use shorter lists." });
const unescape = (text: string) => text.replace(/\\([nt\\])/g, (_, c: string) => ESCAPES[c]);
const lines = (value: unknown) =>
  String(value ?? "")
    .split(/\r?\n/)
    .filter((line) => line.trim() !== "");

export const run: RunTool = (inputs, options) => {
  const separator = unescape(String(options.separator));

  if (options.mode === "combine") {
    const lists = [inputs.text, inputs.second, inputs.third].map(lines).filter((list) => list.length);
    if (lists.length < 2)
      throw new ToolError("invalid_input", "Two lists are needed to combine.", { fix: "Write one item on each line in both boxes." });
    const total = lists.reduce((n, list) => n * list.length, 1);
    if (total > MOST_LINES) throw huge();
    const joiner = unescape(String(options.joiner));
    const longest = lists.reduce((sum, list) => sum + list.reduce((most, item) => Math.max(most, item.length), 0), 0);
    if (total * (longest + joiner.length * lists.length + separator.length) > MOST_CHARACTERS * 2) throw huge();
    const made = lists.reduce<string[][]>((rows, list) => rows.flatMap((row) => list.map((item) => [...row, item])), [[]]);
    const value = made.map((row) => row.join(joiner)).join(separator);
    if (value.length > MOST_CHARACTERS) throw huge();
    return textOutput(value, [count(total, "combination"), lists.map((list) => list.length).join(" × ")]);
  }

  const text = String(inputs.text ?? "");
  if (!text) throw new ToolError("invalid_input", "There is no text to repeat.", { fix: "Type what should be repeated." });
  const times = Number(options.count);
  const numbered = Boolean(options.number) && text.includes("{n}");
  if ((text.length + separator.length + (numbered ? text.length : 0)) * times > MOST_CHARACTERS) throw huge();
  const value = Array.from({ length: times }, (_, i) => (numbered ? text.replaceAll("{n}", String(i + 1)) : text)).join(separator);
  return textOutput(value, [count(times, "copy", "copies"), count([...value].length, "character")]);
};
