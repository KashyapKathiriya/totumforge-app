import { readNumber, short } from "../../core/calc-input";
import { ToolError, type RunTool } from "../../core/contract";
import { count, recordOutput } from "../../core/text";

const classes = (n: number) => count(n, "class", "classes");

export const run: RunTool = (_, options) => {
  const attended = readNumber(options.attended, "Classes attended", { min: 0, max: 100_000 });
  const held = readNumber(options.held, "Classes held", { min: 1, max: 100_000 });
  const target = readNumber(options.target, "Needed %", { min: 1, max: 100 });
  if (attended > held) throw new ToolError("invalid_input", "More classes are attended than were held.", { fix: "Check the two numbers." });
  const now: [string, string] = ["Attendance now", `${short(Math.round((attended / held) * 10000) / 100)}%`];
  // Worked in hundredths of a percent, so that a whole answer is not lost to rounding.
  const have = attended * 100;
  const want = target * held;
  if (have >= want) return recordOutput([now, ["You can miss", classes(Math.floor((have - want) / target + 1e-9))]], ["In a row, from now"]);
  if (target === 100) return recordOutput([now, ["To reach 100%", "No longer possible"]], ["One class was missed"]);
  return recordOutput([now, ["You must attend", classes(Math.ceil((want - have) / (100 - target) - 1e-9))]], ["In a row, from now"]);
};
