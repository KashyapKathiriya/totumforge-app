import type { OptionValues, Output, Sample } from "../../core/contract";

const reads = (url: string, rows: Record<string, string | undefined>, options: OptionValues = {}): Sample => ({
  name: url.slice(0, 50),
  inputs: { url },
  options,
  expect: (output: Output) => {
    if (output.kind !== "record") throw new Error("Not a record");
    for (const [label, value] of Object.entries(rows)) {
      const found = output.rows.find((row) => row.label === label)?.value;
      if (found !== value) throw new Error(`${label}: ${found}`);
    }
  },
});

const samples: Sample[] = [
  reads("https://a:b@x.example.com:8443/p%20q?n=1&s=a+b#top", {
    Protocol: "https",
    User: "a",
    Password: "b",
    Host: "x.example.com",
    Port: "8443",
    Path: "/p q",
    "? n": "1",
    "? s": "a b",
    Fragment: "top",
    "Clean link": undefined,
  }),
  reads("https://example.com/?q=a%2Fb&utm_source=x&fbclid=y", { "Clean link": "https://example.com/?q=a%2Fb" }),
  reads("https://example.com/?utm_source=x", { "Clean link": undefined }, { strip: false }),
  reads("example.com/path", { Protocol: "https", Host: "example.com", Path: "/path" }),
  reads("localhost:3000", { Host: "localhost", Port: "3000" }),
  reads("mailto:a@example.com", { Protocol: "mailto", Path: "a@example.com" }),
  { name: "words", inputs: { url: "not a link" }, error: "invalid_input" },
  { name: "one word", inputs: { url: "hello" }, error: "invalid_input" },
];
export default samples;
