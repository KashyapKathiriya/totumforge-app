import { ToolError, type RunTool } from "../../core/contract";
import { randomBelow } from "../../core/random";
import { count, textOutput } from "../../core/text";
import { WORDS } from "../../core/word-list";

export const run: RunTool = (_, options) => {
  const words = Number(options.words);
  const total = Number(options.count);
  const separator = String(options.separator);
  if (separator.length > 8)
    throw new ToolError("invalid_input", "The separator is too long.", { fix: "Use up to 8 characters, such as - or a space." });

  const make = () => {
    const picked = Array.from({ length: words }, () => WORDS[randomBelow(WORDS.length)]);
    const shaped = options.capital ? picked.map((word) => word[0].toUpperCase() + word.slice(1)) : picked;
    if (options.number) shaped[randomBelow(words)] += String(randomBelow(10));
    return shaped.join(separator);
  };
  // Without a separator two different picks can spell the same text, so the figure is then a slight overstatement.
  const bits = words * Math.log2(WORDS.length) + (options.number ? Math.log2(10 * words) : 0);
  const strength = bits < 50 ? "Weak" : bits < 75 ? "Fair" : "Strong";
  return textOutput(Array.from({ length: total }, make).join("\n"), [
    `${strength}, about ${Math.floor(bits)} bits each`,
    `${words} of ${WORDS.length.toLocaleString("en")} words`,
    count(total, "passphrase"),
  ]);
};
