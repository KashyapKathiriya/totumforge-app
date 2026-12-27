import type { Output, Sample } from "../../core/contract";

const file = `User-agent: *
Disallow: /private/
Allow: /private/press/
Disallow: /*.pdf$

User-agent: Googlebot
User-agent: Bingbot
Disallow: /search
Allow: /search`;

const tests = (path: string, verdict: string, agent = "*"): Sample => ({
  name: `${agent} ${path}`,
  inputs: { mode: "test", robots: file, path, agent },
  expect: `${verdict}: ${path}`,
});
const has =
  (...parts: string[]) =>
  (output: Output) => {
    if (output.kind !== "text") throw new Error("Expected text");
    const all = `${output.value}\n${output.facts.join("\n")}`;
    for (const part of parts) if (!all.includes(part)) throw new Error(`Missing ${part} in ${all}`);
  };

const samples: Sample[] = [
  tests("/private/x", "Blocked"),
  tests("/private/press/1", "Allowed"),
  tests("/a/b.pdf", "Blocked"),
  tests("/a/b.pdf?x=1", "Allowed"),
  tests("/private/x", "Allowed", "Googlebot"),
  tests("/search", "Allowed", "bingbot"),
  tests("/robots.txt", "Allowed"),
  {
    name: "points out mistakes",
    inputs: { mode: "check", robots: "Disallow: /a\nUser-agent: *\nNoindex: /b\nSitemap: /map.xml" },
    expect: has("Line 1", "not a known field", "full address"),
  },
  {
    name: "sitemap",
    inputs: { mode: "sitemap", urls: "https://a.example/?q=1&r=2 2026-03-09\nhttps://a.example/x\nhttps://a.example/x" },
    expect: has("<loc>https://a.example/?q=1&amp;r=2</loc>", "<lastmod>2026-03-09</lastmod>", "1 repeat left out"),
  },
  { name: "relative address", inputs: { mode: "sitemap", urls: "/a" }, error: "invalid_input" },
  { name: "impossible date", inputs: { mode: "sitemap", urls: "https://a.example/ 2026-02-31" }, error: "invalid_input" },
  { name: "empty", inputs: { mode: "test", robots: "" }, error: "invalid_input" },
  tests("/private/x", "Allowed", "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)"),
  { name: "impossible time", inputs: { mode: "sitemap", urls: "https://a.example/ 2026-03-09T25:61:00Z" }, error: "invalid_input" },
];
export default samples;
