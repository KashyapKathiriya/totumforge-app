import type { Sample } from "../../core/contract";

const samples: Sample[] = [
  { name: "formats", inputs: { text: '{"b":1,"a":[true,null]}' }, expect: '{\n  "b": 1,\n  "a": [\n    true,\n    null\n  ]\n}' },
  {
    name: "sorts nested keys",
    inputs: { text: '{"b":{"d":1,"c":2},"a":0}' },
    options: { indent: "0", sort: true },
    expect: '{"a":0,"b":{"c":2,"d":1}}',
  },
  { name: "uses tabs", inputs: { text: "[1]" }, options: { indent: "tab" }, expect: "[\n\t1\n]" },
  { name: "keeps Unicode", inputs: { text: '{"name":"Åsa 🛠"}' }, options: { indent: "0" }, expect: '{"name":"Åsa 🛠"}' },
  { name: "skips a byte order mark", inputs: { text: "\uFEFF[1]" }, options: { indent: "0" }, expect: "[1]" },
  { name: "rejects a trailing comma", inputs: { text: '{"a":1,}' }, error: "invalid_input" },
  { name: "rejects empty input", inputs: { text: "" }, error: "invalid_input" },
  {
    name: "handles a large list",
    inputs: { text: JSON.stringify(Array.from({ length: 50_000 }, (_, id) => ({ id }))) },
    options: { indent: "0" },
    expect: JSON.stringify(Array.from({ length: 50_000 }, (_, id) => ({ id }))),
  },
];
export default samples;
