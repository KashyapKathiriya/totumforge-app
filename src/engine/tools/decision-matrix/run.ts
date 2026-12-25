import Papa from "papaparse";
import { ToolError, type RunTool } from "../../core/contract";
import { count, textOutput } from "../../core/text";

const bad = (message: string, fix: string) => new ToolError("invalid_input", message, { fix });
const tidy = (n: number) => String(+n.toFixed(2));

interface Matrix {
  criteria: string[];
  weights: number[];
  options: string[];
  scores: number[][];
}

function parse(text: string): Matrix {
  if (!text.trim()) throw bad("The table is empty.", "Start with a heading row, then a row of weights, then one row for each choice.");
  if (text.length > 100_000) throw new ToolError("too_large", "The table is too large.", { fix: "Keep to 200 choices and 30 criteria." });
  const delimiter = text.includes("\t") ? "\t" : "";
  const rows = Papa.parse<string[]>(text.trim(), { delimiter, skipEmptyLines: "greedy" }).data.map((row) => row.map((cell) => cell.trim()));
  const [head, ...rest] = rows;
  const criteria = head.slice(1);
  if (!criteria.length || criteria.some((name) => !name))
    throw bad("A criterion has no name.", "The first row names what you judge by, such as Option,Cost,Quality.");
  if (criteria.length > 30) throw new ToolError("too_large", "There are over 30 criteria.", { fix: "Keep the ones that matter." });
  const at = rest.findIndex((row) => /^weights?$/i.test(row[0]));
  const read = (row: string[], what: string) => {
    if (row.length > head.length) throw bad(`${what} has too many cells.`, "Give one number for each criterion.");
    return criteria.map((name, i) => {
      const cell = row[i + 1] ?? "";
      const value = cell ? Number(cell) : NaN;
      if (!Number.isFinite(value) || value < 0 || value > 1e9)
        throw bad(
          `${what}, ${name}: ${cell ? `"${cell}" is not a number from 0 up` : "the number is missing"}.`,
          "Fill every cell with a number, 0 or more.",
        );
      return value;
    });
  };
  const weights = at < 0 ? criteria.map(() => 1) : read(rest[at], "The weights");
  if (!weights.some(Boolean)) throw bad("Every weight is 0.", "Give at least one criterion a weight above 0.");
  const choices = rest.filter((_, i) => i !== at);
  if (!choices.length) throw bad("There are no choices to compare.", "Add one row for each choice: its name, then its scores.");
  if (choices.length > 200) throw new ToolError("too_large", "There are over 200 choices.", { fix: "Shortlist them first." });
  return {
    criteria,
    weights,
    options: choices.map((row, i) => row[0] || `Choice ${i + 1}`),
    scores: choices.map((row, i) => read(row, row[0] || `Choice ${i + 1}`)),
  };
}

export const run: RunTool = (inputs, options) => {
  const { criteria, weights, options: names, scores: given } = parse(String(inputs.table ?? ""));
  // A criterion marked "(lower)" or with a leading minus counts the other way round.
  const lower = criteria.map((name) => /^-|\((lower|less)( is better)?\)\s*$/i.test(name));
  const labels = criteria.map((name) => name.replace(/^-\s*|\s*\((lower|less)( is better)?\)\s*$/gi, ""));
  const turned = criteria.map((_, k) => {
    const column = given.map((row) => row[k]);
    return Math.min(...column) + Math.max(...column);
  });
  const scores = given.map((row) => row.map((value, k) => (lower[k] ? turned[k] - value : value)));
  const sum = weights.reduce((a, b) => a + b, 0);
  const totals = scores.map((row) => row.reduce((total, value, k) => total + value * weights[k], 0));
  const order = names.map((_, i) => i).sort((a, b) => totals[b] - totals[a] || a - b);
  const best = order[0];
  const top = Math.max(...scores.flat()) || 1;
  const ties = order.filter((i) => Math.abs(totals[i] - totals[best]) < 1e-9);

  const table = [
    ["Rank", "Choice", "Score", "Of best possible"],
    ...order.map((i) => [
      String(order.findIndex((other) => Math.abs(totals[other] - totals[i]) < 1e-9) + 1),
      names[i],
      tidy(totals[i] / sum),
      `${Math.round((totals[i] / sum / top) * 100)}%`,
    ]),
  ];

  // How far one weight has to move, the others staying, before another choice draws level and passes.
  const sensitivity = [
    ["Criterion", "Weight", "Winner changes"],
    ...labels.map((label, k) => {
      let change: { weight: number; rival: number; more: boolean } | undefined;
      for (const rival of order.slice(1)) {
        const gap = scores[best][k] - scores[rival][k];
        if (!gap) continue;
        const weight = weights[k] - (totals[best] - totals[rival]) / gap;
        if (weight < -1e-9) continue;
        if (!change || Math.abs(weight - weights[k]) < Math.abs(change.weight - weights[k]))
          change = { weight: Math.max(0, weight), rival, more: gap < 0 };
      }
      const verdict = !change ? "Never" : `${change.more ? "Above" : "Below"} ${tidy(change.weight)}, to ${names[change.rival]}`;
      // Weights cannot go under 0, so a tie exactly there changes nothing.
      return [label, tidy(weights[k]), change && change.weight === 0 && !change.more ? "Never" : verdict];
    }),
  ];

  const render = (rows: string[][]) => {
    if (options.as === "csv") return Papa.unparse(rows, { newline: "\n", escapeFormulae: true });
    const line = (row: string[]) => `| ${row.map((cell) => cell.replace(/\|/g, "\\|").replace(/\n/g, " ")).join(" | ")} |`;
    return [line(rows[0]), line(rows[0].map(() => "---")), ...rows.slice(1).map(line)].join("\n");
  };
  const parts = [render(table), ...(options.sensitivity ? [render(sensitivity)] : [])];
  return textOutput(parts.join("\n\n"), [
    ties.length > 1 ? `Tie: ${ties.map((i) => names[i]).join(" and ")}` : `${names[best]} comes first`,
    `${count(names.length, "choice")}, ${count(criteria.length, "criterion", "criteria")}`,
  ]);
};
