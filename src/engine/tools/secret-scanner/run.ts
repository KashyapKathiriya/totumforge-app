import { ToolError, type EngineFile, type RunTool } from "../../core/contract";
import { count, textOutput } from "../../core/text";
import { scan } from "./scan";

const MOST = 5 * 1024 * 1024;
const tooLarge = () => new ToolError("too_large", "This is more than 5 MB of text.", { fix: "Scan one file or folder at a time." });

export const run: RunTool = async (inputs, options) => {
  const given = (inputs.text ?? "") as string | EngineFile;
  let text: string;
  if (typeof given === "string") text = given;
  else {
    if (given.blob.size > MOST) throw tooLarge();
    text = await given.blob.text();
    if (text.includes("\0")) throw new ToolError("unsupported_format", "This file is not text.", { fix: "Open a text file. Unpack archives first." });
  }
  if (!text.trim()) throw new ToolError("invalid_input", "There is nothing to scan.", { fix: "Paste code, a config file or a log." });
  if (text.length > MOST) throw tooLarge();

  const hits = scan(text, Boolean(options.entropy));
  const lines = text.split("\n").length;
  if (!hits.length)
    return textOutput("No secrets matched the known patterns.\nThis does not prove there are none: short or unusual secrets can slip through.", [
      count(lines, "line"),
    ]);
  // Only the first and last characters are shown, so the report can be shared.
  const hidden = (value: string) =>
    value.length < 12 ? "•".repeat(value.length) : `${value.slice(0, 4)}…${value.slice(-3)} (${value.length} characters)`;
  const report = hits.map(
    ({ line, kind, value, sure, note }) => `Line ${line}: ${kind} [${sure}]${value ? `\n  ${hidden(value)}` : ""}${note ? `\n  ${note}` : ""}`,
  );
  report.push("Revoke and replace any real secret. Deleting it from the file is not enough once it has been shared or committed.");
  const likely = hits.filter((hit) => hit.sure === "likely").length;
  return textOutput(report.join("\n\n"), [count(hits.length, "finding"), `${likely} likely`, count(lines, "line")]);
};
