import { ToolError, type RunTool } from "../../core/contract";
import { count, textOutput } from "../../core/text";
import { explain } from "./explain";

/** Milliseconds. An ordinary search that finds nothing takes far less. */
const SLOW = 500;
const MAX_LISTED = 2000;
const FLAGS = { global: "g", ignoreCase: "i", multiline: "m", dotAll: "s", unicode: "u" };

export const run: RunTool = (inputs, options) => {
  const text = String(inputs.text ?? "");
  const typed = String(inputs.pattern ?? "");
  if (!typed) return textOutput(text, ["Type a pattern to search with"]);

  // A pattern copied from code comes with its slashes and flags.
  const literal = /^\/(.+)\/([a-z]*)$/s.exec(typed);
  const source = literal?.[1] ?? typed;
  const chosen = Object.entries(FLAGS).flatMap(([id, flag]) => (options[id] ? flag : []));
  const asked = [...new Set([...chosen, ...(literal?.[2] ?? "")])].filter((flag) => flag !== "y");
  // \p{L} means nothing without Unicode mode: it would quietly look for the letters "p{L}".
  const needsUnicode = /(?<!\\)(\\\\)*\\[pP]\{/.test(source) && !asked.includes("u") && !asked.includes("v");
  const flags = [...asked, ...(needsUnicode ? ["u"] : [])].join("");
  let pattern: RegExp;
  try {
    pattern = new RegExp(source, flags.includes("v") ? flags.replace("u", "") : flags);
  } catch (error) {
    const details = error instanceof Error ? error.message : String(error);
    throw new ToolError("invalid_input", `This pattern is not valid: ${details.split(": ").at(-1)}.`, {
      fix: "Check the brackets, and put \\ before a character that should stand for itself.",
      details,
    });
  }
  if (options.show === "explain") return textOutput(explain(source, flags.includes("s")), [`/${source}/${flags}`]);

  const all = flags.includes("g");
  const started = performance.now();
  const first = all ? null : pattern.exec(text);
  const matches = all ? [...text.matchAll(pattern)] : first ? [first] : [];
  const facts = [matches.length ? count(matches.length, "match", "matches") : "No match"];
  // Safari ends a search that takes too many steps and reports no match, without an error.
  if (!matches.length && performance.now() - started > SLOW) facts.push("The pattern is very slow, so the browser may have stopped early");
  if (options.show === "replace") return textOutput(text.replace(pattern, String(options.replacement)), facts);
  if (options.show === "groups") {
    const listed = matches.slice(0, MAX_LISTED).map((match, i) => {
      const names = Object.entries(match.groups ?? {});
      const groups = match.slice(1).map((value, n) => {
        // The same text can be in several groups, so names follow the order in the pattern.
        const name = names.length ? groupNames(source)[n] : undefined;
        return `   ${name ?? n + 1}: ${value ?? "(nothing)"}`;
      });
      return [`${i + 1}. ${match[0] || "(empty)"}  at ${match.index}`, ...groups].join("\n");
    });
    if (matches.length > MAX_LISTED) listed.push(`and ${matches.length - MAX_LISTED} more`);
    return textOutput(listed.join("\n"), facts);
  }
  const marks = matches.filter((match) => match[0]).map((match) => ({ start: match.index, end: match.index + match[0].length }));
  return { ...textOutput(text, facts), marks };
};

/** The name of each group in order, or undefined for a numbered one. */
function groupNames(source: string): (string | undefined)[] {
  const bare = source.replace(/\\[\s\S]|\[(?:\\[\s\S]|[^\]\\])*\]/g, "");
  return [...bare.matchAll(/\((?:\?<([^>=!][^>]*)>|(?!\?))/g)].map((match) => match[1]);
}
