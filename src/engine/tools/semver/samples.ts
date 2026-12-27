import type { OptionValues, Sample } from "../../core/contract";

const gives = (versions: string, expect: string, options: OptionValues = {}): Sample => ({
  name: `${versions.replace(/\n/g, " ")} ${JSON.stringify(options)}`,
  inputs: { versions },
  options,
  expect,
});
const list = "1.10.0\n1.9.3\n2.0.0-rc.1\n2.0.0\n1.2.0";

const samples: Sample[] = [
  gives(list, "1.2.0\n1.9.3\n1.10.0\n2.0.0-rc.1\n2.0.0"),
  gives(
    "1.0.0-alpha.beta\n1.0.0-alpha\n1.0.0-alpha.1\n1.0.0-beta.11\n1.0.0-beta.2",
    "1.0.0-alpha\n1.0.0-alpha.1\n1.0.0-alpha.beta\n1.0.0-beta.2\n1.0.0-beta.11",
  ),
  gives(list, "1.9.3\n1.10.0", { range: "^1.3.0" }),
  gives(list, "1.9.3", { range: "~1.9.0" }),
  gives(list, "1.2.0\n1.9.3", { range: ">= 1.0.0 <1.10.0" }),
  gives(list, "1.2.0\n2.0.0", { range: "1.2.x || 2" }),
  gives("0.2.3\n0.3.0", "0.2.3", { range: "^0.2.0" }),
  gives("1.4.2", "1.5.0", { bump: "minor" }),
  gives("2.0.0-rc.1", "2.0.0", { bump: "major" }),
  gives("v1.0.0+build.5", "v1.0.0+build.5"),
  { name: "not a version", inputs: { versions: "1.2" }, error: "invalid_input" },
  { name: "bad range", inputs: { versions: "1.2.0" }, options: { range: "banana" }, error: "invalid_input" },
  gives("1.2.3\n2.3.4\n1.0.0-0a.1", "1.2.3", { range: "1.X" }),
  { name: "leading zero", inputs: { versions: "01.2.3" }, error: "invalid_input" },
  { name: "leading zero in a pre-release", inputs: { versions: "1.2.3-01" }, error: "invalid_input" },
];
export default samples;
