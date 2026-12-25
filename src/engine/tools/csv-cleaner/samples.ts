import type { OptionValues, Output, Sample } from "../../core/contract";

const gives = (name: string, table: string, expect: string, options: OptionValues = {}): Sample => ({ name, inputs: { table }, options, expect });
const holds =
  (...wanted: string[]) =>
  (output: Output) => {
    if (output.kind !== "text") throw new Error("Not text");
    for (const part of wanted) if (!output.value.includes(part)) throw new Error(output.value);
  };

const samples: Sample[] = [
  gives("trims and removes repeats", "a,b\n 1 ,x\n1,x\n,\n2,y", "a,b\n1,x\n2,y"),
  gives("rewrites dates when the column proves the order", "when\n25/12/2026\n3/4/2026\n2026/1/9", "when\n2026-12-25\n2026-04-03\n2026-01-09"),
  gives("leaves unclear dates", "when\n3/4/2026\n5/6/2026", "when\n3/4/2026\n5/6/2026"),
  gives("takes the order chosen", 'when\n3/4/2026\n"Mar 5, 2026"', "when\n2026-03-04\n2026-03-05", { order: "mdy" }),
  gives("fills down", "g;n\na;1\n;2", "g;n\na;1\na;2", { fill: "above" }),
  gives("fills a value and drops empty columns", "a,,b\n1,,\n2,,3", "a,b\n1,0\n2,3", { fill: "value", with: "0" }),
  {
    name: "reports",
    inputs: { table: "a,b\n 1,2\n1,2" },
    options: { show: "report" },
    expect: holds("Duplicate rows removed: 1", "Row 3: removed, same as row 2"),
  },
  gives("already clean", "a,b\n1,2", "a,b\n1,2"),
  { name: "empty", inputs: { table: "" }, error: "invalid_input" },
  { name: "open quote", inputs: { table: 'a,b\n"1,2' }, error: "invalid_input" },
];
export default samples;
