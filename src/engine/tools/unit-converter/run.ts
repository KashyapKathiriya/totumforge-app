import { ungroup } from "../../core/calc-input";
import { ToolError, type RunTool } from "../../core/contract";
import { recordOutput, textOutput } from "../../core/text";
import { BY_NAME, UNITS, type Unit } from "./units";

const HELP = "Write a number and a unit, such as 5 ft 3 in to cm.";
const PART = /\s*(-?(?:\d[\d,]*(?:\.\d+)?|\.\d+)(?:e[+-]?\d+)?)\s*([^\d\s.,-][^\d,]*?(?:\d(?=\s|$))?)(?=\s*-?\.?\d|$)/giy;

function unitNamed(name: string): Unit {
  const unit = BY_NAME.get(name.trim().toLowerCase().replace(/\s+/g, " ").replace(/\.$/, ""));
  if (!unit) throw new ToolError("invalid_input", `“${name.trim()}” is not a unit this tool knows.`, { fix: HELP });
  return unit;
}

/** Reads "5 ft 3 in" as one amount in the base unit. */
function read(text: string): { base: number; unit: Unit } {
  PART.lastIndex = 0;
  let base = 0;
  let unit: Unit | undefined;
  let sign = 1;
  let end = 0;
  for (let part = PART.exec(text); part; part = PART.exec(text)) {
    const next = unitNamed(part[2]);
    const value = Number(ungroup(part[1]));
    if (unit && (next.kind !== unit.kind || next.kind === "Temperature"))
      throw new ToolError("invalid_input", `${unit.symbol} and ${next.symbol} cannot be added together.`, { fix: HELP });
    // "-5 ft 3 in" is minus the whole length.
    if (!unit && value < 0) sign = -1;
    base += next.toBase(unit ? sign * value : value);
    unit = next;
    end = PART.lastIndex;
  }
  if (!unit || text.slice(end).trim()) throw new ToolError("invalid_input", "This is not an amount with a unit.", { fix: HELP });
  return { base, unit };
}

export const run: RunTool = (inputs, options) => {
  const typed = String(inputs.amount ?? "").trim();
  // "in" is also inches, so only a later "to", "in" or "as" followed by a unit splits the text.
  const split = /^(.*\S)\s+(?:to|in|as|->|=)\s+(\D+\d?)$/i.exec(typed);
  const target = split && BY_NAME.has(split[2].trim().toLowerCase()) ? unitNamed(split[2]) : null;
  const toSplit = !target && /\s(?:to|->)\s/i.test(typed) ? unitNamed(typed.split(/\s(?:to|->)\s/i)[1]) : null;
  const { base, unit } = read(target && split ? split[1] : toSplit ? typed.split(/\s(?:to|->)\s/i)[0] : typed);
  const wanted = target ?? toSplit;

  const digits = Number(options.digits);
  const show = (to: Unit) => {
    const value = Number(to.fromBase(base).toPrecision(digits));
    return `${value.toLocaleString("en", { maximumSignificantDigits: digits })} ${to.symbol}`;
  };
  if (wanted) {
    if (wanted.kind !== unit.kind)
      throw new ToolError("invalid_input", `${unit.kind} cannot be turned into ${wanted.kind.toLowerCase()}.`, { fix: HELP });
    return textOutput(show(wanted), [wanted.kind]);
  }
  const others = UNITS.filter((other) => other.kind === unit.kind);
  return recordOutput(
    others.map((other) => [other.symbol, show(other)]),
    [unit.kind],
  );
};
