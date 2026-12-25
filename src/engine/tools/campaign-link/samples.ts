import type { Sample } from "../../core/contract";

const full = { source: "Newsletter", medium: "email", campaign: "Winter Sale" };

const samples: Sample[] = [
  {
    name: "adds tags before the fragment",
    inputs: { urls: "https://example.com/p?id=4#top" },
    options: full,
    expect: "https://example.com/p?id=4&utm_source=newsletter&utm_medium=email&utm_campaign=winter_sale#top",
  },
  {
    name: "replaces old tags in bulk",
    inputs: { urls: "example.com/a?utm_source=x&gclid=1\n\nhttps://example.com/b?q=a%2Fb&utm_medium=y" },
    options: { source: "ads", medium: "cpc", campaign: "c", content: "a&b" },
    expect:
      "https://example.com/a?utm_source=ads&utm_medium=cpc&utm_campaign=c&utm_content=a%26b\n\nhttps://example.com/b?q=a%2Fb&utm_source=ads&utm_medium=cpc&utm_campaign=c&utm_content=a%26b",
  },
  { name: "strips only", inputs: { urls: "https://example.com/?utm_source=x&fbclid=2&a=1" }, expect: "https://example.com/?a=1" },
  {
    name: "keeps other tracking when asked",
    inputs: { urls: "https://example.com/?gclid=1&utm_source=old" },
    options: { strip: false, source: "New", lowercase: false },
    expect: "https://example.com/?gclid=1&utm_source=New",
  },
  { name: "not a link", inputs: { urls: "example.com\nnot a link" }, error: "invalid_input" },
  { name: "mail address", inputs: { urls: "mailto:a@example.com" }, error: "invalid_input" },
  { name: "empty", inputs: { urls: "\n" }, error: "invalid_input" },
];
export default samples;
