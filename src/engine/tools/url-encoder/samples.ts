import type { Sample } from "../../core/contract";

const samples: Sample[] = [
  { name: "encodes a value", inputs: { text: "a b&c=d/é" }, expect: "a%20b%26c%3Dd%2F%C3%A9" },
  { name: "encodes reserved marks", inputs: { text: "(it's)*!" }, expect: "%28it%27s%29%2A%21" },
  {
    name: "keeps the structure of a URL",
    inputs: { text: "https://x.io/a b?q=1&r=%20" },
    options: { scope: "url" },
    expect: "https://x.io/a%20b?q=1&r=%20",
  },
  { name: "encodes form data", inputs: { text: "bar clamp + vise" }, options: { scope: "form" }, expect: "bar+clamp+%2B+vise" },
  { name: "decodes form data", inputs: { text: "bar+clamp+%2B+vise" }, options: { mode: "decode", scope: "form" }, expect: "bar clamp + vise" },
  { name: "decodes line by line", inputs: { text: "a%20b\nc%2Fd" }, options: { mode: "decode" }, expect: "a b\nc/d" },
  { name: "rejects a broken sequence", inputs: { text: "100%" }, options: { mode: "decode" }, error: "invalid_input" },
  { name: "rejects half an emoji", inputs: { text: "\uD83D" }, error: "invalid_input" },
  { name: "splits Windows lines", inputs: { text: "a b\r\nc" }, options: { lines: true }, expect: "a%20b\nc" },
  { name: "keeps an IPv6 host", inputs: { text: "http://[::1]:80/a b" }, options: { scope: "url" }, expect: "http://[::1]:80/a%20b" },
];
export default samples;
