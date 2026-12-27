import type { OptionValues, Sample } from "../../core/contract";

const finds = (kind: string, text: string, expect: string, options: OptionValues = {}): Sample => ({
  name: `${kind}: ${text.slice(0, 30)}`,
  inputs: { text },
  options: { kind, ...options },
  expect,
});

const samples: Sample[] = [
  finds("email", "To a.b+c@mail.example.co.uk, a@x.io and a@x.io.", "a.b+c@mail.example.co.uk\na@x.io"),
  finds("email", "a@x.io a@x.io", "a@x.io\na@x.io", { unique: false }),
  finds("url", "(see https://example.com/a?b=1). Also http://x.org!", "https://example.com/a?b=1\nhttp://x.org"),
  finds("number", "-4 and 1,250.50 but not v2", "-4\n1,250.50"),
  finds("date", "2026-12-25, 5 Jan 2027, March 3, 2028 and 01/02/26", "2026-12-25\n5 Jan 2027\nMarch 3, 2028\n01/02/26"),
  finds("hashtag", "#oak #2024 a#b #wood_work", "#oak\n#wood_work"),
  finds("custom", "TF-12 and TF-3", "TF-3\nTF-12", { pattern: "TF-\\d+", sort: true }),
  finds("email", "nothing here", ""),
  { name: "bad pattern", inputs: { text: "a" }, options: { kind: "custom", pattern: "[" }, error: "invalid_input" },
  finds("url", "(https://en.wikipedia.org/wiki/Foo_(bar)).", "https://en.wikipedia.org/wiki/Foo_(bar)"),
  finds("date", "2026-12-25T10:00", "2026-12-25"),
];
export default samples;
