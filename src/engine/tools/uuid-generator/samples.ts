import type { Output, Sample } from "../../core/contract";

const lines = (output: Output) => {
  if (output.kind !== "text") throw new Error("Expected text");
  return output.value.split("\n");
};
const all = (pattern: RegExp, total: number) => (output: Output) => {
  const ids = lines(output);
  if (ids.length !== total || new Set(ids).size !== total) throw new Error("Expected that many different ids");
  const wrong = ids.find((id) => !pattern.test(id));
  if (wrong) throw new Error(`Unexpected id ${wrong}`);
};
const sorted = (output: Output) => {
  const ids = lines(output);
  if (ids.join() !== [...ids].sort().join()) throw new Error("The ids are not in order");
};

const samples: Sample[] = [
  { name: "makes v4", options: { count: 100 }, expect: all(/^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/, 100) },
  { name: "makes v7", options: { count: 1000, version: "7" }, expect: all(/^[\da-f]{8}-[\da-f]{4}-7[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/, 1000) },
  { name: "keeps v7 in order", options: { count: 1000, version: "7" }, expect: sorted },
  { name: "makes ULIDs", options: { count: 1000, version: "ulid" }, expect: all(/^[0-7][\dA-HJKMNP-TV-Z]{25}$/, 1000) },
  { name: "keeps ULIDs in order", options: { count: 1000, version: "ulid" }, expect: sorted },
  { name: "writes other forms", options: { count: 2, format: "braces", upper: true }, expect: all(/^\{[\dA-F-]{36}\}$/, 2) },
  { name: "writes compact ids", options: { count: 2, format: "compact" }, expect: all(/^[\da-f]{32}$/, 2) },
];
export default samples;
