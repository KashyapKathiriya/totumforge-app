import type { OptionValues, Output, Sample } from "../../core/contract";

const finds = (search: string, first: string, total?: number, options: OptionValues = {}): Sample => ({
  name: search,
  inputs: { search },
  options,
  expect: (output: Output) => {
    if (output.kind !== "record" || output.rows[0].label !== first) throw new Error(output.kind === "record" ? output.rows[0].label : "Not a record");
    if (total !== undefined && output.rows.length !== total) throw new Error(`${output.rows.length} rows`);
  },
});

const samples: Sample[] = [
  finds("404", "404 Not Found", 1),
  finds("3xx", "300 Multiple Choices", 8),
  finds("too many requests", "429 Too Many Requests"),
  finds("Content-Type:", "Content-Type"),
  finds(".svg", "image/svg+xml", 1),
  finds("delete", "DELETE"),
  finds("cors", "OPTIONS"),
  finds("json", "application/json", undefined, { kind: "mime" }),
  { name: "no match", inputs: { search: "zzzz" }, error: "invalid_input" },
  { name: "empty", inputs: { search: "" }, error: "invalid_input" },
];
export default samples;
