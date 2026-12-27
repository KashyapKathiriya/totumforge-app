import type { OptionValues, Sample } from "../../core/contract";

const gives = (cells: string, expect: string, options: OptionValues = {}): Sample => ({
  name: `${options.to ?? "markdown"}: ${cells.replace(/\n/g, " ")}`,
  inputs: { cells },
  options,
  expect,
});

const samples: Sample[] = [
  gives("a,b\n1,x|y", "| a   | b    |\n| --- | ---- |\n| 1   | x\\|y |"),
  gives('n\tnote\n1\t"two\nlines"', "| n   | note      |\n| --- | --------- |\n| 1   | two lines |"),
  gives('a;"b;c"', "|     |     |\n| --- | --- |\n| a   | b;c |", { header: false }),
  gives(
    "a,b\n<1>",
    "<table>\n  <thead>\n    <tr><th>a</th><th>b</th></tr>\n  </thead>\n  <tbody>\n    <tr><td>&lt;1&gt;</td><td></td></tr>\n  </tbody>\n</table>",
    { to: "html" },
  ),
  gives("a_b,50%", "\\begin{tabular}{ll}\na\\_b & 50\\% \\\\\n\\end{tabular}", { to: "latex", header: false }),
  gives("part,qty\nclamp,2", "part   qty\n-----  ---\nclamp  2", { to: "plain" }),
  gives("", ""),
  { name: "open quote", inputs: { cells: 'a,b\n"x,1\n2,3' }, error: "invalid_input" },
  { name: "quote after a space", inputs: { cells: 'a, "b, c"\n1,2' }, expect: "| a   | b, c |\n| --- | ---- |\n| 1   | 2    |" },
];
export default samples;
