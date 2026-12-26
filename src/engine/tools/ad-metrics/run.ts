import { ungroup } from "../../core/calc-input";
import { ToolError, type RunTool } from "../../core/contract";
import { count, recordOutput } from "../../core/text";

type Name = "spend" | "impressions" | "clicks" | "conversions" | "revenue";
const WORDS: Record<string, Name> = {
  spend: "spend",
  cost: "spend",
  "ad spend": "spend",
  "amount spent": "spend",
  impressions: "impressions",
  impression: "impressions",
  views: "impressions",
  clicks: "clicks",
  click: "clicks",
  "link clicks": "clicks",
  conversions: "conversions",
  conversion: "conversions",
  sales: "conversions",
  orders: "conversions",
  revenue: "revenue",
  value: "revenue",
  "conversion value": "revenue",
};
const fix = "Write one on each line, such as spend: 500 or clicks: 1,200.";

function read(source: string) {
  const found: Partial<Record<Name, number>> = {};
  let currency = "";
  source.split(/\r?\n/).forEach((raw, i) => {
    const line = raw.trim();
    if (!line) return;
    const at = { line: i + 1, column: 1 };
    const match = /^([a-z][a-z ]*?)\s*(?:[:=\t]|\s)\s*([$€£₹¥]?)\s*([\d,]+(?:\.\d+)?|\.\d+)\s*([km]?)$/i.exec(line);
    const name = match && WORDS[match[1].toLowerCase().replace(/\s+/g, " ")];
    if (!match || !name) throw new ToolError("invalid_input", `Line ${i + 1} is not a number this tool knows.`, { fix, at });
    if (found[name] !== undefined)
      throw new ToolError("invalid_input", `Line ${i + 1} gives ${name} a second time.`, { fix: "Keep one line for each.", at });
    const value = Number(ungroup(match[3])) * ({ k: 1000, m: 1_000_000 }[match[4].toLowerCase()] ?? 1);
    if (!Number.isFinite(value)) throw new ToolError("invalid_input", `Line ${i + 1} is not a number.`, { fix, at });
    currency ||= match[2];
    found[name] = value;
  });
  return { found, currency };
}

export const run: RunTool = (inputs) => {
  const source = String(inputs.numbers ?? "");
  if (source.length > 2000) throw new ToolError("too_large", "That is more than one campaign's numbers.", { fix });
  const { found, currency } = read(source);
  const { spend, impressions, clicks, conversions, revenue } = found;
  const number = (value: number) => value.toLocaleString("en", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const money = (value: number) => `${value < 0 ? "-" : ""}${currency}${number(Math.abs(value))}`;

  const rows: [string, string][] = [];
  /** Skips a figure when a number is missing or the divisor is zero. */
  const add = (label: string, top: number | undefined, bottom: number | undefined, show: (ratio: number) => string) => {
    if (top !== undefined && bottom) rows.push([label, show(top / bottom)]);
  };
  const percent = (ratio: number) => `${number(ratio * 100)}%`;
  add("CTR (click-through rate)", clicks, impressions, percent);
  add("CPC (cost per click)", spend, clicks, money);
  add("CPM (cost per 1,000 views)", spend, impressions, (ratio) => money(ratio * 1000));
  add("Conversion rate", conversions, clicks, percent);
  add("CPA (cost per conversion)", spend, conversions, money);
  add("ROAS (return on ad spend)", revenue, spend, (ratio) => `${number(ratio)}x (${percent(ratio)})`);
  add("Average order value", revenue, conversions, money);
  if (revenue !== undefined && spend !== undefined) rows.push(["Revenue minus spend", money(revenue - spend)]);
  if (!rows.length)
    throw new ToolError("invalid_input", "No figure can be worked out from these numbers.", {
      fix: "Give at least two, such as clicks and impressions, or spend and clicks.",
    });

  const missing = (["spend", "impressions", "clicks", "conversions", "revenue"] as const).filter((name) => found[name] === undefined);
  return recordOutput(rows, [count(rows.length, "figure"), ...(missing.length ? [`Not given: ${missing.join(", ")}`] : [])]);
};
