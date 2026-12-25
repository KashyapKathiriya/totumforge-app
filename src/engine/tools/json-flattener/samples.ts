import type { OptionValues, Sample } from "../../core/contract";

const both = (nested: unknown, flat: object, options: OptionValues = {}): Sample[] => [
  {
    name: `flatten ${JSON.stringify(nested)}`,
    inputs: { json: JSON.stringify(nested) },
    options: { mode: "flatten", ...options },
    expect: JSON.stringify(flat, null, 2),
  },
  {
    name: `unflatten ${JSON.stringify(flat)}`,
    inputs: { json: JSON.stringify(flat) },
    options: { mode: "unflatten", ...options },
    expect: JSON.stringify(nested, null, 2),
  },
];

const samples: Sample[] = [
  ...both({ a: { b: 1, c: [true, { d: null }] } }, { "a.b": 1, "a.c.0": true, "a.c.1.d": null }),
  ...both({ a: [], b: {} }, { a: [], b: {} }),
  ...both({ a: { b: 1 } }, { "a/b": 1 }, { separator: "/" }),
  ...both(5, { "": 5 }),
  ...both({ a: { "2": 1 } }, { "a.2": 1 }),
  { name: "clash", inputs: { json: '{"a":1,"a.b":2}' }, options: { mode: "unflatten" }, error: "invalid_input" },
  { name: "bad", inputs: { json: "{" }, error: "invalid_input" },
];
export default samples;
