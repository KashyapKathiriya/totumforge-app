import { ToolError, type RunTool } from "../../core/contract";
import { count, textOutput } from "../../core/text";

interface Version {
  text: string;
  core: [number, number, number];
  pre: string[];
}
// The rules of semver.org: no leading zeros in numbers, and no empty part between dots.
const SHAPE =
  /^v?(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-((?:0|[1-9]\d*|\d*[a-z-][\da-z-]*)(?:\.(?:0|[1-9]\d*|\d*[a-z-][\da-z-]*))*))?(?:\+[\da-z-]+(?:\.[\da-z-]+)*)?$/i;

function parse(text: string): Version | null {
  const [, a, b, c, pre] = SHAPE.exec(text.trim()) ?? [];
  return a === undefined ? null : { text: text.trim(), core: [Number(a), Number(b), Number(c)], pre: pre ? pre.split(".") : [] };
}

/** The order from semver.org: a pre-release comes before its release. */
function compare(a: Version, b: Version): number {
  for (let i = 0; i < 3; i++) if (a.core[i] !== b.core[i]) return a.core[i] - b.core[i];
  if (!a.pre.length || !b.pre.length) return b.pre.length - a.pre.length;
  for (let i = 0; i < Math.min(a.pre.length, b.pre.length); i++) {
    const [x, y] = [a.pre[i], b.pre[i]];
    if (x === y) continue;
    const [nx, ny] = [/^\d+$/.test(x), /^\d+$/.test(y)];
    if (nx && ny) return Number(x) - Number(y);
    if (nx !== ny) return nx ? -1 : 1;
    return x < y ? -1 : 1;
  }
  return a.pre.length - b.pre.length;
}

type Test = (version: Version) => boolean;
const bad = (part: string) =>
  new ToolError("invalid_input", `“${part}” is not part of a range this tool reads.`, { fix: "Write ^1.2.0, ~1.2.0, >=1.0.0 <2.0.0 or 1.x." });

function comparator(part: string): Test {
  const [, sign = "", rest] = /^(\^|~|>=|<=|>|<|=)?v?(.*)$/.exec(part)!;
  const [numbers, ...tail] = rest.split("-");
  const pieces = numbers.split(".");
  const wild = pieces.findIndex((piece) => /^x$/i.test(piece) || piece === "*");
  const given = wild >= 0 ? wild : pieces.length;
  if (pieces.length > 3 || pieces.slice(0, given).some((piece) => !/^\d+$/.test(piece))) throw bad(part);
  const full = [0, 1, 2].map((i) => (i < given ? Number(pieces[i]) : 0)) as Version["core"];
  const low: Version = { text: "", core: full, pre: tail.length ? tail.join("-").split(".") : [] };
  const next = (at: number): Version => ({ text: "", core: full.map((n, i) => (i < at ? n : i === at ? n + 1 : 0)) as Version["core"], pre: ["0"] });
  const between =
    (upper: Version): Test =>
    (v) =>
      compare(v, low) >= 0 && compare(v, upper) < 0;
  if (given === 0) return () => true;
  if (sign === "^") return between(next(full[0] > 0 || given === 1 ? 0 : full[1] > 0 || given === 2 ? 1 : 2));
  if (sign === "~") return between(next(given === 1 ? 0 : 1));
  if (sign === ">=") return (v) => compare(v, low) >= 0;
  if (sign === ">") return given < 3 ? (v) => compare(v, next(given - 1)) >= 0 : (v) => compare(v, low) > 0;
  if (sign === "<") return (v) => compare(v, low) < 0;
  if (sign === "<=") return given < 3 ? (v) => compare(v, next(given - 1)) < 0 : (v) => compare(v, low) <= 0;
  return given < 3 ? between(next(given - 1)) : (v) => compare(v, low) === 0;
}

function range(text: string): Test {
  const either = text.split("||").map((group) =>
    group
      .trim()
      .replace(/(>=|<=|>|<|=|\^|~)\s+/g, "$1")
      .split(/\s+/)
      .filter(Boolean)
      .map(comparator),
  );
  return (v) =>
    either.some((all) => all.every((test) => test(v))) &&
    // A pre-release only matches a range that names one for the same numbers.
    (!v.pre.length || text.includes(`${v.core.join(".")}-`));
}

export const run: RunTool = (inputs, options) => {
  const lines = String(inputs.versions ?? "")
    .split(/[\n,]+/)
    .map((line) => line.trim())
    .filter(Boolean);
  let versions = lines.map((line) => {
    const version = parse(line);
    if (!version)
      throw new ToolError("invalid_input", `“${line.slice(0, 40)}” is not a version.`, {
        fix: "Write three numbers without leading zeros, such as 1.4.0.",
      });
    return version;
  });
  const wanted = String(options.range).trim();
  if (wanted) versions = versions.filter(range(wanted));
  versions.sort(compare);
  if (options.order === "down") versions.reverse();
  const at = ["major", "minor", "patch"].indexOf(String(options.bump));
  const written = versions.map(({ text, core, pre }) => {
    if (at < 0) return text;
    // Releasing 2.0.0-rc.1 gives 2.0.0 rather than skipping it.
    if (pre.length && core.slice(at + 1).every((n) => n === 0)) return core.join(".");
    return core.map((n, i) => (i < at ? n : i === at ? n + 1 : 0)).join(".");
  });
  const facts = [count(written.length, "version")];
  if (wanted) facts.push(`${lines.length - written.length} outside the range`);
  return textOutput(written.join("\n"), facts);
};
