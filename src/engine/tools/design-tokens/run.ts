import { ToolError, type RunTool } from "../../core/contract";
import { count, textOutput } from "../../core/text";
import { readTokens, writeConfig, writeCss, writeJson } from "./convert";

export const run: RunTool = (inputs, options) => {
  const text = String(inputs.tokens ?? "");
  if (text.length > 1_000_000) throw new ToolError("too_large", "This file is over 1 MB.", { fix: "Convert one group at a time." });
  const tokens = readTokens(text);
  const facts = [count(tokens.length, "token")];
  if (options.to === "json") return textOutput(writeJson(tokens), facts, "json");
  if (options.to === "css") return textOutput(writeCss(tokens, ":root"), facts);
  if (options.to === "theme") return textOutput(writeCss(tokens, "@theme"), facts);
  const { text: config, left } = writeConfig(tokens);
  if (left.length) facts.push(`${count(left.length, "token")} in no Tailwind group left out`);
  return textOutput(config, facts);
};
