import type { OptionValues, Output, Sample } from "../../core/contract";

const text = (output: Output) => {
  if (output.kind !== "text") throw new Error("Not text");
  return output.value;
};
const looks = (name: string, options: OptionValues, pattern: RegExp): Sample => ({
  name,
  options,
  expect: (output: Output) => {
    if (!pattern.test(text(output))) throw new Error(text(output).slice(0, 300));
  },
});

const samples: Sample[] = [
  looks("default CSV", {}, /^id,name,email,joined,city\n1,[^,]+,[a-z]+\.[a-z]+1@example\.(com|net|org),20\d\d-\d\d-\d\d,[^,\n]+\n2,/),
  looks("JSON", { format: "json", rows: 2, schema: "n:int(5..5), ok:bool" }, /"n": 5,\s+"ok": (true|false)/),
  looks(
    "SQL",
    { format: "sql", rows: 1, schema: "id:id(100), note:pick(it's)", table: "parts" },
    /^INSERT INTO "parts" \("id", "note"\) VALUES\n {2}\(100, 'it''s'\);$/,
  ),
  looks("German", { locale: "de-DE", rows: 3, schema: "phone, country" }, /^phone,country\n(\+49 30 23125\d{3},Deutschland\n?){3}$/),
  looks(
    "uuid and range",
    { rows: 1, schema: "u:uuid, d:date(2024-02-29..2024-02-29), p:price(2..2)" },
    /\n[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12},2024-02-29,2$/,
  ),
  {
    name: "same seed, same rows",
    options: { seed: "7" },
    expect: async (output) => {
      const { run } = await import("./run");
      const { default: tool } = await import("./tool");
      const { cleanOptions } = await import("../../core/contract");
      const context = { signal: new AbortController().signal, progress: () => {} };
      const again = await run({}, cleanOptions(tool, { seed: "7" }), context);
      const other = await run({}, cleanOptions(tool, { seed: "8" }), context);
      if (text(again) !== text(output) || text(other) === text(output)) throw new Error("Seed not honoured");
    },
  },
  { name: "unknown type", options: { schema: "a:banana" }, error: "invalid_input" },
  { name: "empty schema", options: { schema: " " }, error: "invalid_input" },
  { name: "bad date", options: { schema: "d:date(2023-02-29..2023-03-01)" }, error: "invalid_input" },
  { name: "too much", options: { rows: 10000, schema: Array.from({ length: 30 }, (_, i) => `f${i}:int`).join(",") }, error: "too_large" },
  looks("a narrow range stays inside", { rows: 50, schema: "x:float(0.001..0.002)" }, /^x(\n0\.00[12]){50}$/),
];
export default samples;
