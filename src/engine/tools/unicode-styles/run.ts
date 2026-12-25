import { ToolError, type RunTool } from "../../core/contract";
import { count, textOutput } from "../../core/text";
import { STYLES } from "./styles";

const MAX = 100_000;
const WARNING = "Screen readers may spell these out or skip them";

export const run: RunTool = (inputs, options) => {
  const text = String(inputs.text ?? "");
  if (!text.trim()) throw new ToolError("invalid_input", "There is no text to style.", { fix: "Type a few words." });
  if (text.length > MAX) throw new ToolError("too_large", "This is too much text to style.", { fix: "Use at most 100,000 characters." });
  const chosen = String(options.style);
  if (chosen !== "all") {
    const style = STYLES.find((s) => s.id === chosen)!;
    return { ...textOutput(style.apply(text), [style.name, WARNING]), wrap: true };
  }
  return {
    kind: "record",
    rows: STYLES.map((style) => ({ label: style.name, value: style.apply(text) })),
    facts: [count(STYLES.length, "style"), WARNING],
  };
};
