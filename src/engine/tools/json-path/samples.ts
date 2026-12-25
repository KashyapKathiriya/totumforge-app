import type { OptionValues, Sample } from "../../core/contract";

const data = '{"items":[{"name":"Clamp","price":12},{"name":"Bit","price":4}],"open":true}';
const flat = (value: unknown) => JSON.stringify(value, null, 2);
const path = (expression: string, expect: unknown, options: OptionValues = {}): Sample => ({
  name: `${expression} ${JSON.stringify(options)}`,
  inputs: { json: data, path: expression },
  options,
  expect: flat(expect),
});
const jmes = (expression: string, expect: unknown): Sample => ({
  name: `jmespath ${expression}`,
  inputs: { json: data, jmespath: expression },
  options: { language: "jmespath" },
  expect: flat(expect),
});

const samples: Sample[] = [
  path("$.items[?@.price > 10].name", ["Clamp"]),
  path("$..price", [12, 4]),
  path("$.items[1].name", ["$['items'][1]['name']"], { show: "paths" }),
  path("$.open", [{ path: "$['open']", value: true }], { show: "both" }),
  path("$.missing", []),
  jmes("items[?price > `10`].name", ["Clamp"]),
  jmes("missing", null),
  { name: "bad path", inputs: { json: data, path: "$[" }, error: "invalid_input" },
  { name: "bad jmespath", inputs: { json: data, jmespath: "items[" }, options: { language: "jmespath" }, error: "invalid_input" },
  { name: "bad JSON", inputs: { json: "{", path: "$" }, error: "invalid_input" },
];
export default samples;
