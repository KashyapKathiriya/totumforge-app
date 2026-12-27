import type { Output, Sample } from "../../core/contract";

const has = (name: string, templates: string, check: (value: string) => boolean): Sample => ({
  name,
  inputs: { templates },
  expect: (output: Output) => {
    if (output.kind !== "text" || !check(output.value)) throw new Error(output.kind === "text" ? output.value : "Not text");
  },
});
const tests = (own: string, paths: Record<string, string>, templates = ""): Sample => ({
  name: `test ${own.replace(/\n/g, " ")} ${templates}`,
  inputs: { templates, own, paths: Object.keys(paths).join("\n") },
  options: { mode: "test" },
  expect: (output: Output) => {
    if (output.kind !== "record") throw new Error("Not a record");
    for (const row of output.rows) if (!row.value.startsWith(paths[row.label])) throw new Error(`${row.label}: ${row.value}`);
  },
});

const samples: Sample[] = [
  has("two templates", "node, macOS", (v) => v.startsWith("# Node\nnode_modules/\n") && v.includes("\n\n# macOS\n.DS_Store\n")),
  has("no repeats", "nextjs\nreact\nnext", (v) => v.match(/^build\/$/gm)?.length === 1 && v.match(/# Next\.js/g)?.length === 1),
  tests("*.log\n!keep.log\nbuild/\n/todo.txt", {
    "a/b.log": "Ignored",
    "keep.log": "Kept by !keep.log",
    "build/x.js": "Ignored",
    build: "Kept, no",
    "src/build/": "Ignored",
    "todo.txt": "Ignored",
    "a/todo.txt": "Kept, no",
  }),
  tests("logs/\n!logs/keep.txt\ndocs/**/*.tmp\nfoo/**\na?[0-9]", {
    "logs/keep.txt": "Ignored",
    "docs/x.tmp": "Ignored",
    "docs/a/b/x.tmp": "Ignored",
    "foo/bar": "Ignored",
    "foo/": "Kept",
    ab7: "Ignored",
    abc: "Kept",
  }),
  tests("", { ".env": "Ignored", ".env.example": "Kept by", "app/.env.local": "Ignored", "#a#": "Ignored" }, "env, emacs"),
  { name: "unknown template", inputs: { templates: "cobol" }, error: "invalid_input" },
  { name: "nothing", inputs: { templates: "" }, error: "invalid_input" },
  { name: "no paths", inputs: { templates: "node" }, options: { mode: "test" }, error: "invalid_input" },
  tests("a[[:digit:]]", { a5: "Ignored", "a:": "Kept" }),
];
export default samples;
