import type { OptionValues, Output, Sample } from "../../core/contract";

const gives = (text: string, expect: string, options: OptionValues = {}): Sample => ({
  name: `${text.slice(0, 30)} ${JSON.stringify(options)}`,
  inputs: { text },
  options,
  expect,
});
const env = "# c\nexport A=1\nB=\"two\\nlines\" # x\nC='it'\\''s $HOME'\nD=a # note\nE=a#b\nF=";

const samples: Sample[] = [
  gives(env, JSON.stringify({ A: "1", B: "two\nlines", C: "it's $HOME", D: "a", E: "a#b", F: "" }, null, 2)),
  gives(env, "export A='1'\nexport B='two\nlines'\nexport C='it'\\''s $HOME'\nexport D='a'\nexport E='a#b'\nexport F=''", { to: "shell" }),
  gives('{"ID":12345678901234567890,"ON":true,"S":"a b","Q":"it\'s\\nx"}', "ID=12345678901234567890\nON=true\nS='a b'\nQ=\"it's\\nx\"", {
    to: "env",
  }),
  gives("environment:\n  - A=x=y\n  - B=1.0", "A=x=y\nB=1.0", { to: "docker-env" }),
  gives("A: 007\nB: null", "A=007\nB=null", { to: "env" }),
  gives("P=a$b\nQ='x y'", 'environment:\n  P: "a$$b"\n  Q: "x y"', { to: "compose" }),
  gives("P=1\nQ='x y'", "docker run \\\n  -e P=1 \\\n  -e Q='x y' \\\n  IMAGE", { to: "docker-run" }),
  {
    name: "compares",
    inputs: { text: "A=1\nB=2\nC=3", other: '{"A":"1","B":"9","D":"4"}' },
    options: { action: "compare" },
    expect: (output: Output) => {
      if (output.kind !== "record" || output.rows.map((r) => r.label).join() !== "B,C,D") throw new Error(JSON.stringify(output));
    },
  },
  { name: "no equals", inputs: { text: "A=1\nnonsense" }, error: "invalid_input" },
  { name: "open quote", inputs: { text: 'A="x' }, error: "invalid_input" },
  { name: "nested", inputs: { text: '{"a":{"b":1}}' }, error: "invalid_input" },
  { name: "empty", inputs: { text: "" }, error: "invalid_input" },
  gives("A=yes\nB=12:30", 'A: "yes"\nB: "12:30"', { to: "yaml" }),
];
export default samples;
