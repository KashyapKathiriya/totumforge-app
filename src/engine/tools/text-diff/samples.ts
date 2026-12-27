import type { DiffOutput, Output, Sample } from "../../core/contract";

const check = (test: (diff: DiffOutput) => boolean) => (output: Output) => {
  if (output.kind !== "diff" || !test(output)) throw new Error(`Unexpected comparison: ${JSON.stringify(output).slice(0, 600)}`);
};
const changed = (diff: DiffOutput) => diff.rows.filter((row) => row.type === "changed").length;
const lines = (total: number) => Array.from({ length: total }, (_, i) => `line ${i}`);

const samples: Sample[] = [
  {
    name: "marks the words that changed",
    inputs: { before: "port: 3000\nend", after: "port: 4000\nend" },
    expect: check(({ rows: [row], facts, patch }) => {
      if (row.type !== "changed") return false;
      const marked = (parts: { text: string; changed: boolean }[] = []) => parts.filter((part) => part.changed).map((part) => part.text);
      return (
        marked(row.left?.parts).join() === "3000" &&
        marked(row.right?.parts).join() === "4000" &&
        facts[0] === "1 line added" &&
        patch.includes("-port: 3000\n+port: 4000")
      );
    }),
  },
  {
    name: "finds added and removed lines",
    inputs: { before: "a\nb\nc", after: "a\nc\nd" },
    expect: check(({ rows }) => {
      const [, gone, , come] = rows;
      return rows.length === 4 && gone.type === "changed" && !gone.right && come.type === "changed" && !come.left && come.right?.line === 3;
    }),
  },
  { name: "sees equal texts", inputs: { before: "same", after: "same" }, expect: check((diff) => !changed(diff) && diff.facts[0].includes("same")) },
  { name: "ignores spaces", inputs: { before: "a  b\n", after: "a b" }, options: { whitespace: true }, expect: check((diff) => !changed(diff)) },
  { name: "ignores case", inputs: { before: "Tool", after: "tool" }, options: { case: true }, expect: check((diff) => !changed(diff)) },
  {
    name: "treats Windows line ends as equal",
    inputs: { before: "a\r\nb", after: "a\nb" },
    expect: check((diff) => !changed(diff) && diff.facts[0].includes("line endings")),
  },
  { name: "compares with nothing", inputs: { before: "", after: "new" }, expect: check((diff) => changed(diff) === 1) },
  {
    name: "hides equal lines in a long text",
    inputs: { before: lines(20_000).join("\n"), after: lines(20_000).with(10_000, "different").join("\n") },
    options: { changes: true },
    expect: check(({ rows }) => rows.length === 9 && rows[0].type === "skipped" && rows[0].count === 9997),
  },
  { name: "refuses text that is too long", inputs: { before: "x".repeat(5_000_001), after: "" }, error: "too_large" },
];
export default samples;
