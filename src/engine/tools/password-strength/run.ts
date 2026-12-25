import { ToolError, type RecordRow, type RunTool } from "../../core/contract";
import { count } from "../../core/text";
import { estimate } from "./estimate";

const RATES: [string, number][] = [
  ["Website that limits tries (100 an hour)", 100 / 3600],
  ["Website with no limit (10 a second)", 10],
  ["Stolen slow hash (10,000 a second)", 1e4],
  ["Stolen fast hash (10 billion a second)", 1e10],
];

const UNITS: [number, string][] = [
  [31_556_952, "year"],
  [2_629_746, "month"],
  [86_400, "day"],
  [3600, "hour"],
  [60, "minute"],
  [1, "second"],
];
function duration(seconds: number): string {
  if (seconds < 1) return "less than a second";
  const [size, unit] = UNITS.find(([size]) => seconds >= size)!;
  const n = seconds / size;
  if (unit === "year" && n >= 1e6)
    return n >= 1e12 ? "more than a trillion years" : `about ${Math.round(n / 1e6).toLocaleString("en")} million years`;
  return `about ${count(Math.round(n), unit)}`;
}
const amount = (n: number) => (n < 1e6 ? Math.round(n).toLocaleString("en") : n.toExponential(1).replace("e+", " × 10^"));

/** Only this much is examined, so that a pasted essay does not stall the page. */
const MOST = 100;

export const run: RunTool = (inputs) => {
  const typed = String(inputs.password ?? "");
  if (!typed) throw new ToolError("invalid_input", "There is no password to check.", { fix: "Type the password you want to test." });
  const characters = [...typed];
  const { guesses, parts } = estimate(characters.slice(0, MOST).join(""));
  // The average attacker is half way through when they find it.
  const tried = guesses / 2;
  const score = guesses < 1e3 ? 0 : guesses < 1e6 ? 1 : guesses < 1e8 ? 2 : guesses < 1e10 ? 3 : 4;
  const verdict = ["Very weak", "Weak", "Fair", "Good", "Strong"][score];
  const tone = score < 2 ? ("bad" as const) : score > 2 ? ("good" as const) : undefined;

  const rows: RecordRow[] = [
    { label: "Strength", value: `${verdict} (${score} of 4)`, ...(tone ? { tone } : {}) },
    { label: "Guesses needed", value: amount(guesses), note: `${Math.round(Math.log2(guesses))} bits` },
    ...RATES.map(([label, rate]) => ({ label, value: duration(tried / rate) })),
    ...parts
      .filter((part) => part.reason)
      .slice(0, 12)
      .map((part) => ({ label: `“${part.text}”`, value: part.reason, tone: "bad" as const })),
  ];
  const tips: string[] = [];
  if (characters.length < 12) tips.push("Make it longer. 14 characters or more is a good aim.");
  if (score < 4) tips.push("Use several unrelated words, or a password manager.");
  if (tips.length) rows.push({ label: "Advice", value: tips.join(" ") });
  const facts = [verdict, count(characters.length, "character")];
  if (characters.length > MOST) facts.push(`Only the first ${MOST} are examined`);
  return { kind: "record", rows, facts };
};
