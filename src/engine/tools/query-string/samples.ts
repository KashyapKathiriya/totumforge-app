import type { OptionValues, Output, Sample } from "../../core/contract";

const reads = (name: string, text: string, data: unknown, options: OptionValues = {}): Sample => ({
  name,
  inputs: { text },
  options,
  expect: (output: Output) => {
    if (output.kind !== "text" || JSON.stringify(JSON.parse(output.value)) !== JSON.stringify(data))
      throw new Error(output.kind === "text" ? output.value : "Not text");
  },
});
const builds = (name: string, data: unknown, expect: string, options: OptionValues = {}): Sample => ({
  name,
  inputs: { text: JSON.stringify(data) },
  options,
  expect,
});

const samples: Sample[] = [
  reads("link with arrays and nesting", "https://x.test/s?tag[]=a&tag[]=b&user[name]=Ada+L&page=2#top", {
    tag: ["a", "b"],
    user: { name: "Ada L" },
    page: "2",
  }),
  reads("repeated names and types", "a=1&a=2&b=true&c=007", { a: [1, 2], b: true, c: "007" }, { types: true }),
  reads("list of objects", "i[0][n]=x&i[1][n]=y&q=what%3F&bad=%zz", { i: [{ n: "x" }, { n: "y" }], q: "what?", bad: "%zz" }),
  reads("comma lists", "a=1,2&b=x%2Cy", { a: ["1", "2"], b: "x,y" }, { arrays: "comma" }),
  builds("brackets", { tag: ["a b", "c&d"], f: { min: 1, none: null } }, "tag[]=a%20b&tag[]=c%26d&f[min]=1&f[none]="),
  builds("repeat with plus", { q: "a b", id: [1, 2] }, "q=a+b&id=1&id=2", { arrays: "repeat", space: "plus" }),
  builds("objects in a list", { i: [{ n: "x" }] }, "i%5B0%5D%5Bn%5D=x", { encode: true }),
  { name: "clashing shapes", inputs: { text: "a=1&a[b]=2" }, error: "invalid_input" },
  { name: "broken JSON", inputs: { text: "{a:1}" }, error: "invalid_input" },
  { name: "empty", inputs: { text: "" }, error: "invalid_input" },
  reads("words that look like numbers", "a=Infinity&b=NaN&c=1.5", { a: "Infinity", b: "NaN", c: 1.5 }, { types: true }),
  reads("a link with = in its path", "https://x.example/p=1/?a=2", { a: "2" }),
  { name: "a 20-digit id", inputs: { text: '{"id":12345678901234567890}' }, expect: "id=12345678901234567890" },
];
export default samples;
