import type { OptionValues, Sample } from "../../core/contract";

const gives = (name: string, tokens: string, to: string, expect: string, options: OptionValues = {}): Sample => ({
  name,
  inputs: { tokens },
  options: { to, ...options },
  expect,
});

const samples: Sample[] = [
  gives(
    "JSON to CSS",
    '{"color":{"$type":"color","brand":{"$value":"#123456"},"link":{"$value":"{color.brand}"}}}',
    "css",
    ":root {\n  --color-brand: #123456;\n  --color-link: var(--color-brand);\n}",
  ),
  gives(
    "old config keys to theme",
    '{"colors":{"blue":{"500":"#00f","DEFAULT":"#00e"}},"borderRadius":{"lg":"12px"}}',
    "theme",
    "@theme {\n  --color-blue-500: #00f;\n  --color-blue: #00e;\n  --radius-lg: 12px;\n}",
  ),
  gives(
    "CSS to JSON",
    ":root { --color-ink: #111; --color-text: var(--color-ink); } .dark { --color-ink: #eee; }",
    "json",
    JSON.stringify({ color: { ink: { $value: "#111", $type: "color" }, text: { $value: "{color.ink}" } } }, null, 2),
  ),
  gives(
    "CSS to config",
    "--color-blue-500: #00f;\n--spacing-4: 1rem;\n--other: 1;",
    "config",
    'module.exports = {\n  theme: {\n    extend: {\n      "colors": {\n        "blue": {\n          "500": "#00f"\n        }\n      },\n      "spacing": {\n        "4": "1rem"\n      }\n    },\n  },\n};',
  ),
  gives("font list", '{"fontFamily":{"sans":["Open Sans","sans-serif"]}}', "css", ':root {\n  --font-sans: "Open Sans", sans-serif;\n}'),
  { name: "bad JSON", inputs: { tokens: "{a:1}" }, error: "invalid_input" },
  { name: "no tokens", inputs: { tokens: "body { color: red }" }, error: "invalid_input" },
  { name: "braces in a value", inputs: { tokens: '{"a":"x; } body {"}' }, error: "invalid_input" },
  { name: "empty", inputs: { tokens: "" }, error: "invalid_input" },
  gives("a renamed reference follows", ":root{--brandColor:#111;--myText:var(--brandColor)}", "css", ":root {\n  --brand-color: #111;\n  --my-text: var(--brand-color);\n}"),
  gives(
    "a shadow with a color token",
    '{"s":{"$type":"shadow","$value":{"offsetX":0,"offsetY":"2px","color":"{c.a}"}},"c":{"a":{"$value":"#fff"}}}',
    "css",
    ":root {\n  --s: 0 2px var(--c-a);\n  --c-a: #fff;\n}",
  ),
];
export default samples;
