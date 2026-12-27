import { ToolError, type RunTool } from "../../core/contract";
import { recordOutput } from "../../core/text";

const SPECIAL = ["setuid", "setgid", "sticky"];

function read(text: string): number {
  if (/^[0-7]{3,4}$/.test(text)) return parseInt(text, 8);
  // "ls -l" puts the kind of file first, and a mark for extra attributes last.
  const bare = text.replace(/^(.{10})[.+@]$/, "$1");
  const letters = bare.length === 10 ? bare.slice(1) : bare;
  if (!/^([r-][w-][xsS-]){2}[r-][w-][xtT-]$/.test(letters))
    throw new ToolError("invalid_input", `“${text.slice(0, 20)}” is not a file mode.`, { fix: "Write it as 755 or rwxr-xr-x." });
  let mode = 0;
  [...letters].forEach((letter, i) => {
    if ("rwxst".includes(letter)) mode |= 0o400 >> i;
    if ("sStT".includes(letter)) mode |= 0o4000 >> Math.floor(i / 3);
  });
  return mode;
}

export const run: RunTool = (inputs) => {
  const mode = read(String(inputs.mode ?? "").trim());
  const who = [0, 1, 2].map((i) => {
    const bits = (mode >> (6 - i * 3)) & 7;
    const special = mode & (0o4000 >> i);
    const run = bits & 1 ? "x" : "-";
    const last = special ? (i === 2 ? (bits & 1 ? "t" : "T") : bits & 1 ? "s" : "S") : run;
    return {
      letters: `${bits & 4 ? "r" : "-"}${bits & 2 ? "w" : "-"}${last}`,
      words: ["read", "write", "run"].filter((_, b) => bits & (4 >> b)).join(", ") || "nothing",
    };
  });
  const octal = mode.toString(8).padStart(mode > 0o777 ? 4 : 3, "0");
  const rows: [string, string][] = [
    ["Octal", octal],
    ["Symbolic", who.map((w) => w.letters).join("")],
    ["Owner", who[0].words],
    ["Group", who[1].words],
    ["Others", who[2].words],
    ["Command", `chmod ${octal} file`],
  ];
  const special = SPECIAL.filter((_, i) => mode & (0o4000 >> i));
  if (special.length) rows.push(["Special", special.join(", ")]);
  return recordOutput(rows, mode & 0o002 ? ["Anyone can change this file"] : []);
};
