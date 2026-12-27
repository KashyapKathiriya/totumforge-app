import type { OptionValues, Sample } from "../../core/contract";

const gives = (text: string, expect: string, options: OptionValues = {}): Sample => ({
  name: `${text.replace(/\n/g, " ")} ${JSON.stringify(options)}`,
  inputs: { text },
  options,
  expect,
});

const samples: Sample[] = [
  gives('{"a":1}\n\n{"a":2}\n', JSON.stringify([{ a: 1 }, { a: 2 }], null, 2)),
  gives('[{"a":1},{"a":2}]', '{"a":1}\n{"a":2}', { mode: "lines" }),
  gives("[1]\n[2]", "[1]\n[2]", { mode: "lines" }),
  gives('{"a":1}\n{"a":2}\n{"b":2}', '{"a":2}', { mode: "lines", key: "a=2" }),
  gives('{"a":"x"}\n{"b":1}', '{"a":"x"}', { mode: "lines", key: "a" }),
  gives("", "[]"),
  { name: "bad line", inputs: { text: "{}\n{" }, error: "invalid_input" },
  gives('{"a":12345678901234567890}\n{"a":12345678901234567891}', '{"a":12345678901234567891}', { mode: "lines", key: "a=12345678901234567891" }),
  gives('{"a":1.0}\n{"a":2}', '{"a":1.0}', { mode: "lines", key: "a=1.0" }),
];
export default samples;
