import { readNumber, short } from "../../core/calc-input";
import { ToolError, type RunTool } from "../../core/contract";
import { count, recordOutput } from "../../core/text";

const LETTERS: Record<string, number> = { "A+": 4, A: 4, "A-": 3.7, "B+": 3.3, B: 3, "B-": 2.7, "C+": 2.3, C: 2, "C-": 1.7, "D+": 1.3, D: 1, "D-": 0.7, F: 0 };

export const run: RunTool = (inputs, options) => {
  const ten = options.scale === "10";
  let points = 0;
  let credits = 0;
  let courses = 0;
  for (const [i, line] of String(inputs.courses).split("\n").entries()) {
    if (!line.trim()) continue;
    const wrong = (message: string) =>
      new ToolError("invalid_input", `Line ${i + 1}: ${message}`, {
        fix: `Write the line as name, grade, credits, such as "Maths, ${ten ? "8" : "A"}, 4".`,
        at: { line: i + 1, column: 1 },
      });
    // The last two parts are the grade and credits, so a course name may hold commas.
    const parts = line.split(/[,;\t]/).map((part) => part.trim());
    if (parts.length < 2) throw wrong("a grade and credits are needed.");
    const worth = readNumber(parts.at(-1), "Credits", { min: 0, max: 100 });
    const grade = parts.at(-2)!;
    const point = ten ? readNumber(grade, "Grade", { min: 0, max: 10 }) : LETTERS[grade.toUpperCase().replace("−", "-")];
    if (point === undefined) throw wrong(`"${grade}" is not a letter grade.`);
    points += point * worth;
    credits += worth;
    courses++;
  }
  if (!credits) throw new ToolError("invalid_input", "No credits to average.", { fix: "Give at least one course more than 0 credits." });
  return recordOutput(
    [
      ["GPA", short(Math.round((points / credits) * 100) / 100)],
      ["Credits", short(credits)],
    ],
    [count(courses, "course"), `Out of ${ten ? 10 : 4}`],
  );
};
