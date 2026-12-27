import type { Output, Sample } from "../../core/contract";
import { compile } from "./expression";

const chart = (lines: number) => async (output: Output) => {
  if (output.kind !== "file") throw new Error("Not a file");
  const svg = await output.file.blob.text();
  if (svg.split("<path").length - 1 !== lines || svg.includes("NaN")) throw new Error("Bad chart");
};
const value = (source: string, x: number, wanted: number) => {
  const found = compile(source)({ x, a: 2, b: 3, c: 0 });
  if (Math.abs(found - wanted) > 1e-9) throw new Error(`${source} gave ${found}`);
};

const samples: Sample[] = [
  { name: "two functions", inputs: { functions: "sin(x)\ny = x^2/10" }, expect: chart(2) },
  { name: "a pole and a gap", inputs: { functions: "1/x\nsqrt(x)\ntan(x)" }, expect: chart(3) },
  {
    name: "order of operations",
    inputs: { functions: "x" },
    expect: () => {
      value("-x^2", 3, -9);
      value("2x + b", 4, 11);
      value("2^-1 + a(x+1)", 1, 4.5);
      value("2^3^2", 0, 512);
      value("max(x, b) - log2(8)", 1, 0);
    },
  },
  { name: "flat line", inputs: { functions: "3" }, expect: chart(1) },
  { name: "unknown name", inputs: { functions: "alert(1)" }, error: "invalid_input" },
  { name: "open bracket", inputs: { functions: "sin(x" }, error: "invalid_input" },
  { name: "nothing", inputs: { functions: " " }, error: "invalid_input" },
  { name: "backwards range", inputs: { functions: "x" }, options: { from: "5", to: "1" }, error: "invalid_input" },
  { name: "scientific notation", inputs: { functions: "x" }, expect: () => value("1e3*x + 2e-2", 1, 1000.02) },
];
export default samples;
