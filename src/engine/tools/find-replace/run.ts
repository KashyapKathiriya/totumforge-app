import { ToolError, type RunTool } from "../../core/contract";
import { count, textOutput } from "../../core/text";

export const run: RunTool = (inputs, options) => {
  const text = String(inputs.text ?? "");
  const find = String(inputs.find ?? "");
  const replace = String(inputs.replace ?? "");
  if (!find) return textOutput(text, ["Type something to find"]);

  let source = options.regex ? find : find.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  if (options.word) source = `(?<![\\p{L}\\p{N}_])(?:${source})(?![\\p{L}\\p{N}_])`;
  let pattern: RegExp;
  try {
    pattern = new RegExp(source, `gmu${options.case ? "" : "i"}`);
  } catch (error) {
    const details = error instanceof Error ? error.message : String(error);
    throw new ToolError("invalid_input", "This pattern is not valid.", { fix: "Put \\ before a character that should stand for itself.", details });
  }
  const found = text.match(pattern)?.length ?? 0;
  // Without the regex switch, "$1" is just text.
  const value = options.regex ? text.replace(pattern, replace) : text.replace(pattern, () => replace);
  return { ...textOutput(value, [`${count(found, "match", "matches")} replaced`]), wrap: true };
};
