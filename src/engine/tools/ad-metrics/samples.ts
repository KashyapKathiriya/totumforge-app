import type { Output, Sample } from "../../core/contract";

const gives = (numbers: string, rows: Record<string, string | undefined>): Sample => ({
  name: numbers.replace(/\n/g, "; ").slice(0, 60),
  inputs: { numbers },
  expect: (output: Output) => {
    if (output.kind !== "record") throw new Error("Not a record");
    for (const [label, value] of Object.entries(rows)) {
      const found = output.rows.find((row) => row.label.startsWith(label))?.value;
      if (found !== value) throw new Error(`${label}: ${found}`);
    }
  },
});

const samples: Sample[] = [
  gives("spend: $500\nimpressions: 120,000\nclicks: 1,800\nconversions: 90\nrevenue: $2,100", {
    CTR: "1.50%",
    CPC: "$0.28",
    CPM: "$4.17",
    "Conversion rate": "5.00%",
    CPA: "$5.56",
    ROAS: "4.20x (420.00%)",
  }),
  gives("clicks 50\nimpressions 2k", { CTR: "2.50%", CPC: undefined }),
  gives("spend = 100\nrevenue = 60", { ROAS: "0.60x (60.00%)", "Revenue minus spend": "-40.00" }),
  gives("cost: 10\nclicks: 0\nimpressions: 1000", { CTR: "0.00%", CPC: undefined, CPM: "10.00" }),
  { name: "empty", inputs: { numbers: "" }, error: "invalid_input" },
  { name: "one number", inputs: { numbers: "spend: 5" }, error: "invalid_input" },
  { name: "unknown word", inputs: { numbers: "likes: 5" }, error: "invalid_input" },
  { name: "twice", inputs: { numbers: "clicks: 5\nclicks: 6" }, error: "invalid_input" },
];
export default samples;
