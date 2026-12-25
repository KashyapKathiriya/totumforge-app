import type { Sample } from "../../core/contract";

const gives = (before: string, after: string, patch: object[]): Sample => ({
  name: `${before} → ${after}`,
  inputs: { before, after },
  expect: JSON.stringify(patch, null, 2),
});

const samples: Sample[] = [
  gives('{"a":1,"b":2}', '{"b":2,"a":1}', []),
  gives('{"a":1}', '{"a":2,"c":null}', [
    { op: "replace", path: "/a", value: 2 },
    { op: "add", path: "/c", value: null },
  ]),
  gives("[1,2,3]", "[1]", [
    { op: "remove", path: "/2" },
    { op: "remove", path: "/1" },
  ]),
  gives("[1]", "[1,2]", [{ op: "add", path: "/-", value: 2 }]),
  gives('{"a/b~":1}', "{}", [{ op: "remove", path: "/a~1b~0" }]),
  gives('{"a":[]}', '{"a":{}}', [{ op: "replace", path: "/a", value: {} }]),
  { name: "bad", inputs: { before: "{", after: "1" }, error: "invalid_input" },
];
export default samples;
