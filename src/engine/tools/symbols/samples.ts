import type { OptionValues, Output, Sample } from "../../core/contract";

const finds = (query: string, first: string, options: OptionValues = {}): Sample => ({
  name: `${query} ${JSON.stringify(options)}`,
  inputs: { query },
  options,
  expect: (output: Output) => {
    if (output.kind !== "record" || output.rows[0].value !== first) throw new Error(output.kind === "record" ? output.rows[0].value : "Not a record");
  },
});

const samples: Sample[] = [
  finds("euro", "€"),
  finds("rupee", "&#x20B9;", { copy: "entity" }),
  finds("rightwards arrow", "&rarr;", { copy: "entity" }),
  finds("not equal", "U+2260", { copy: "code" }),
  finds("thumbs up", "👍"),
  finds("warning", "⚠️"),
  finds("→", "U+2192", { copy: "code" }),
  finds("U+00A9", "©"),
  finds("&#8364;", "€"),
  finds("&hellip;", "…"),
  { name: "nothing found", inputs: { query: "qqqq" }, error: "invalid_input" },
  { name: "empty", inputs: { query: " " }, error: "invalid_input" },
];
export default samples;
