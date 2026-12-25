import type { Output, Sample } from "../../core/contract";

const has =
  (...parts: string[]) =>
  (output: Output) => {
    if (output.kind !== "text") throw new Error("Expected text");
    for (const part of parts) if (!output.value.includes(part)) throw new Error(`No ${part} in\n${output.value}`);
  };
const two = "Choice,Price,Finish\nWeight,3,1\nOak,2,5\nPine,4,2";

const samples: Sample[] = [
  // Oak: 2×3 + 5 = 11, Pine: 4×3 + 2 = 14. Price would have to fall under 1.5 for Oak to win.
  {
    name: "ranks and finds the tipping weight",
    inputs: { table: two },
    expect: has("| 1 | Pine | 3.5 | 70% |", "| Price | 3 | Below 1.5, to Oak |", "| Finish | 1 | Above 2, to Oak |"),
  },
  { name: "lower is better turns round", inputs: { table: "Choice,Price (lower)\nOak,9\nPine,3" }, expect: has("| 1 | Pine | 9 |") },
  {
    name: "without weights all count alike",
    inputs: { table: "c,a,b\nx,1,5\ny,5,1" },
    options: { sensitivity: false },
    expect: has("| 1 | x | 3 |", "| 1 | y | 3 |"),
  },
  { name: "as CSV", inputs: { table: two }, options: { as: "csv" }, expect: has("Rank,Choice,Score,Of best possible\n1,Pine,3.5,70%") },
  { name: "rejects an empty cell", inputs: { table: "c,a,b\nx,1," }, error: "invalid_input" },
  { name: "rejects words", inputs: { table: "c,a\nx,good" }, error: "invalid_input" },
  { name: "rejects all zero weights", inputs: { table: "c,a\nweight,0\nx,1" }, error: "invalid_input" },
  { name: "needs a choice", inputs: { table: "c,a" }, error: "invalid_input" },
];
export default samples;
