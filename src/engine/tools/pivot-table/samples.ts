import type { OptionValues, Sample } from "../../core/contract";

const table = "region,item,units\nNorth,saw,2\nSouth,saw,5\nNorth,drill,3\nNorth,saw,4";
const gives = (name: string, options: OptionValues, expect: string, input = table): Sample => ({ name, inputs: { table: input }, options, expect });

const samples: Sample[] = [
  gives("sums with defaults", {}, "region,Sum of units\nNorth,9\nSouth,5\nTotal,14"),
  gives("spreads across", { across: "item" }, "region,drill,saw,Total\nNorth,3,6,9\nSouth,0,5,5\nTotal,3,11,14"),
  gives("averages the rows, not the averages", { how: "average" }, "region,Average of units\nNorth,3\nSouth,5\nTotal,3.5"),
  gives("counts two groups", { how: "count", rows: "region, item", totals: false }, "region,item,Count\nNorth,drill,1\nNorth,saw,2\nSouth,saw,1"),
  gives("median and odd values", { how: "median", value: "v", totals: false }, "k,Middle of v\na,2\nb,", "k,v\na,1\na,3\nb,n/a"),
  gives("different values", { how: "unique", value: "item", totals: false }, "region,Different of item\nNorth,2\nSouth,1"),
  { name: "no numbers", inputs: { table: "a,b\nx,y" }, error: "invalid_input" },
  { name: "unknown column", inputs: { table }, options: { rows: "nope" }, error: "invalid_input" },
  { name: "headings only", inputs: { table: "a,b" }, error: "invalid_input" },
  { name: "empty", inputs: { table: "" }, error: "invalid_input" },
  gives("counts nothing as 0", { across: "item", how: "unique" }, "region,drill,saw,Total\nNorth,1,2,3\nSouth,0,1,1\nTotal,1,3,4"),
];
export default samples;
