import type { OptionValues, Sample } from "../../core/contract";

const gives = (language: string, code: string, expect: string, options: OptionValues = {}): Sample => ({
  name: `${language} ${JSON.stringify(options)}`,
  inputs: { code },
  options: { language, ...options },
  expect,
});

const samples: Sample[] = [
  gives("javascript", 'const a={b:1,c:"x"}', 'const a = { b: 1, c: "x" };'),
  gives("javascript", 'const a="x";', "const a = 'x'", { semi: false, single: true }),
  gives("typescript", "function f(a:number):void{return}", "function f(a: number): void {\n    return;\n}", { indent: "4" }),
  gives("css", "a{color:red;margin:0}", "a {\n  color: red;\n  margin: 0;\n}"),
  gives("html", "<ul><li>a</li><li>b</li></ul>", "<ul>\n  <li>a</li>\n  <li>b</li>\n</ul>"),
  gives("graphql", "query{user(id:1){name}}", "query {\n  user(id: 1) {\n    name\n  }\n}"),
  gives("markdown", "#  Title\n*  one", "# Title\n\n- one"),
  gives("yaml", "a:    1\nb:\n      - x", "a: 1\nb:\n  - x"),
  { name: "broken", inputs: { code: "const = ;" }, error: "invalid_input" },
  { name: "empty", inputs: { code: "  " }, error: "invalid_input" },
];
export default samples;
