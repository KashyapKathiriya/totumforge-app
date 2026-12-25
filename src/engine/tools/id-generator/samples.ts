import type { OptionValues, Output, Sample } from "../../core/contract";

const looks = (name: string, options: OptionValues, pattern: RegExp, total = 5): Sample => ({
  name,
  options,
  expect: (output: Output) => {
    if (output.kind !== "text") throw new Error("Not text");
    const ids = output.value.split("\n");
    if (ids.length !== total || new Set(ids).size !== total || !ids.every((id) => pattern.test(id))) throw new Error(output.value);
  },
});

const samples: Sample[] = [
  looks("nano id", {}, /^[\w-]{21}$/),
  looks("own alphabet", { alphabet: "abc123", size: 40, count: 3 }, /^[abc123]{40}$/, 3),
  looks("cuid2", { kind: "cuid2" }, /^[a-z][\da-z]{23}$/),
  looks("long cuid2", { kind: "cuid2", length: 32, count: 200 }, /^[a-z][\da-z]{31}$/, 200),
  looks("object id", { kind: "objectid", count: 100 }, /^[\da-f]{24}$/, 100),
  { name: "repeated letters", options: { alphabet: "aa" }, error: "invalid_input" },
  { name: "one letter", options: { alphabet: "a" }, error: "invalid_input" },
];
export default samples;
