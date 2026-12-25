import type { Sample } from "../../core/contract";

const gives = (operation: string, a: string, b: string, expect: string): Sample => ({
  name: `${operation} ${a.replace(/\n/g, "; ")}`,
  inputs: { a, b },
  options: { operation },
  expect,
});

const samples: Sample[] = [
  gives("multiply", "1 2\n3 4", "5 6\n7 8", "19  22\n43  50"),
  gives("add", "[1, 2]", "[1/2, 3]", "1.5  5"),
  gives("determinant", "1 2\n3 4", "", "-2"),
  gives("determinant", "1 2\n2 4", "", "0"),
  gives("inverse", "4 7\n2 6", "", " 0.6  -0.7\n-0.2   0.4"),
  gives("solve", "2 1\n1 3", "3\n5", "0.8\n1.4"),
  gives("transpose", "1 2 3", "", "1\n2\n3"),
  gives("rank", "1 2 3\n2 4 6", "", "1"),
  { name: "no inverse", inputs: { a: "1 2\n2 4" }, options: { operation: "inverse" }, error: "invalid_input" },
  { name: "no solution", inputs: { a: "1 1\n1 1", b: "1\n2" }, options: { operation: "solve" }, error: "invalid_input" },
  { name: "ragged", inputs: { a: "1 2\n3", b: "1" }, error: "invalid_input" },
  { name: "sizes differ", inputs: { a: "1 2", b: "1 2" }, error: "invalid_input" },
  { name: "empty", inputs: { a: "" }, options: { operation: "rank" }, error: "invalid_input" },
];
export default samples;
