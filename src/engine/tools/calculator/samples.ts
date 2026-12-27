import type { OptionValues, Sample } from "../../core/contract";

const gives = (expressions: string, expect: string, options: OptionValues = {}): Sample => ({
  name: expressions.slice(0, 50),
  inputs: { expressions },
  options: { show: "results", ...options },
  expect,
});

const samples: Sample[] = [
  gives("price = 24.5\nqty = 3 # boxes\n\nprice * qty", "24.5\n3\n\n73.5"),
  gives("200+10%\n200-10%\n50%+50%\n200+2*10%\n100+(2+3)%+10%", "220\n180\n1\n200.2\n115.5"),
  gives("-2^2\n2^3^2\n2(3+4)\n10 % 3\n50%\n5!", "-4\n512\n14\n1\n0.5\n120"),
  gives("sqrt(16) + log(1000) + round(2.5)\nsin(30)\ncos(90)", "10\n0.5\n0", { angle: "deg" }),
  gives("0.1 + 0.2\n2^100\nncr(52, 5)", "0.3\n1267650600228229401496703205376\n2598960", { mode: "exact" }),
  gives("1/3 + 1/6\n2/3\nsqrt(9/16)\n(-8)^(1/3)", "0.5\n2/3 (0.666666666666…)\n0.75\n-2", { mode: "exact" }),
  { name: "expression shown", inputs: { expressions: "r = 2\npi * r^2" }, expect: "r = 2\npi * r^2 = 12.5663706144" },
  { name: "divide by zero", inputs: { expressions: "1/0" }, error: "invalid_input" },
  { name: "unknown name", inputs: { expressions: "x + 1" }, error: "invalid_input" },
  { name: "unbalanced", inputs: { expressions: "(1 + 2" }, error: "invalid_input" },
  { name: "huge power", inputs: { expressions: "9^9^9" }, options: { mode: "exact" }, error: "too_large" },
  { name: "deep nesting", inputs: { expressions: "-".repeat(5000) + "1" }, error: "too_large" },
  gives("sin(1e-13)\nround(1e-7, 8)", "1e-13\n1e-7"),
  gives("9007199254740992\nncr(1000, 998)", "9007199254740992\n499500"),
  gives("-7 % 3\n5.5 % (-2)", "2\n-0.5"),
];
export default samples;
