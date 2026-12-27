import type { OptionValues, Sample } from "../../core/contract";

const shows = (show: string, expect: string, options: OptionValues = {}): Sample => ({
  name: `${show} ${JSON.stringify(options)}`,
  inputs: { left: "b\nA\nc\nc", right: "a\nd\n\nc " },
  options: { show, ...options },
  expect,
});

const samples: Sample[] = [
  shows("shared", "A\nc"),
  shows("shared", "c", { case: true }),
  shows("left", "b"),
  shows("right", "d"),
  shows("union", "b\nA\nc\nd"),
  shows("union", "A\nb\nc\nd", { sort: true }),
  { name: "empty", inputs: { left: "", right: "" }, expect: "" },
  { name: "one letter stored in two ways", inputs: { left: "caf\u00e9", right: "cafe\u0301" }, options: { show: "shared" }, expect: "caf\u00e9" },
];
export default samples;
