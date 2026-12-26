import type { RunTool } from "../../core/contract";
import { count, textOutput } from "../../core/text";

/** Puts "item 9" before "item 10". */
const order = new Intl.Collator("en", { numeric: true });

/** A list of nothing but numbers is sorted by value, so that -225 comes before -119. */
function byValue(lines: string[]) {
  return lines.every((line) => /^\s*[+-]?(\d+(\.\d+)?|\.\d+)\s*$/.test(line))
    ? (a: string, b: string) => Number(a) - Number(b)
    : order.compare;
}

function shuffle(lines: string[]) {
  const random = new Uint32Array(1);
  for (let i = lines.length - 1; i > 0; i--) {
    const j = crypto.getRandomValues(random)[0] % (i + 1);
    [lines[i], lines[j]] = [lines[j], lines[i]];
  }
  return lines;
}

export const run: RunTool = (inputs, options) => {
  const text = String(inputs.text ?? "").replace(/\r\n?/g, "\n");
  const separator = String(options.separator).replaceAll("\\t", "\t");
  let lines = text === "" ? [] : text.replace(/\n$/, "").split("\n");
  if (options.action === "split" && separator) lines = lines.flatMap((line) => line.split(separator));
  if (options.trim) lines = lines.map((line) => line.trim());
  if (options.empty) lines = lines.filter((line) => line.trim());
  const total = lines.length;

  switch (options.action) {
    case "sort":
      lines.sort(byValue(lines));
      break;
    case "sortDown":
      lines.sort(byValue(lines)).reverse();
      break;
    case "length":
      lines.sort((a, b) => [...a].length - [...b].length || order.compare(a, b));
      break;
    case "reverse":
      lines.reverse();
      break;
    case "shuffle":
      shuffle(lines);
      break;
    case "unique":
      lines = [...new Set(lines)];
      break;
    case "number":
      lines = lines.map((line, i) => `${String(i + 1).padStart(String(total).length)}. ${line}`);
      break;
    case "wrap":
      lines = lines.map((line) => `${options.before}${line}${options.after}`);
      break;
  }
  const facts = [count(lines.length, "line")];
  if (options.action === "unique") facts.push(`${count(total - lines.length, "duplicate")} removed`);
  return textOutput(lines.join(options.action === "join" ? separator : "\n"), facts);
};
