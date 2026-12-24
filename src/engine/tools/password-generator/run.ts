import { ToolError, type RunTool } from "../../core/contract";
import { randomBelow } from "../../core/random";
import { textOutput } from "../../core/text";

export const run: RunTool = (_, options) => {
  const length = Number(options.length);
  const symbols = [...new Set(String(options.custom).replace(/[\s\p{L}\p{N}]/gu, ""))].join("");
  const sets = [
    options.lower && "abcdefghijklmnopqrstuvwxyz",
    options.upper && "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
    options.digits && "0123456789",
    options.symbols && symbols,
  ]
    .filter((set): set is string => Boolean(set))
    .map((set) => [...(options.clear ? set.replace(/[lI1O0]/g, "") : set)]);
  if (!sets.length) throw new ToolError("invalid_input", "No characters are allowed.", { fix: "Turn on at least one kind of character." });

  const all = sets.flat();
  const make = () => {
    // Drawing again until every kind appears keeps each valid password equally likely.
    for (;;) {
      const password = Array.from({ length }, () => all[randomBelow(all.length)]);
      if (sets.every((set) => password.some((char) => set.includes(char)))) return password.join("");
    }
  };
  const bits = Math.floor(length * Math.log2(all.length));
  const strength = bits < 50 ? "Weak" : bits < 75 ? "Fair" : "Strong";
  return textOutput(Array.from({ length: Number(options.count) }, make).join("\n"), [`${strength}, about ${bits} bits each`]);
};
