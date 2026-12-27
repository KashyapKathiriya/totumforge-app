import { ToolError, type RunTool } from "../../core/contract";
import { escapeXml } from "../../core/svg-doc";
import { count, textOutput } from "../../core/text";
import { parseRobots, testPath } from "./robots";

const bad = (message: string, fix: string) => new ToolError("invalid_input", message, { fix });

function sitemap(source: string) {
  const lines = source
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  if (!lines.length) throw bad("There are no addresses.", "Write one full address on each line.");
  if (lines.length > 50_000)
    throw new ToolError("too_large", "A sitemap holds at most 50,000 addresses.", { fix: "Split the list into several sitemaps." });
  const seen = new Set<string>();
  const hosts = new Set<string>();
  const entries: string[] = [];
  lines.forEach((line, i) => {
    const [address, date, ...more] = line.split(/\s+/);
    let url: URL;
    try {
      if (!/^https?:\/\//i.test(address)) throw 0;
      url = new URL(address);
    } catch {
      throw bad(`Line ${i + 1} is not a full web address.`, "Start each line with https://.");
    }
    if (more.length) throw bad(`Line ${i + 1} has too much on it.`, "Write the address, then at most a date. Encode spaces as %20.");
    if (date) {
      const m = /^(\d{4})-(\d{2})-(\d{2})(T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2}))?$/.exec(date);
      if (!m || new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).toISOString().slice(0, 10) !== date.slice(0, 10) || Number.isNaN(Date.parse(date)))
        throw bad(`Line ${i + 1} has a date that does not exist.`, "Write dates as 2026-03-09.");
    }
    hosts.add(`${url.protocol}//${url.host}`);
    if (url.href.length >= 2048) throw bad(`Line ${i + 1} is longer than an address may be.`, "Keep addresses under 2,048 characters.");
    if (seen.has(url.href)) return;
    seen.add(url.href);
    entries.push(`  <url>\n    <loc>${escapeXml(url.href)}</loc>\n${date ? `    <lastmod>${date}</lastmod>\n` : ""}  </url>`);
  });
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.join("\n")}\n</urlset>\n`;
  if (new TextEncoder().encode(xml).length > 52_428_800)
    throw new ToolError("too_large", "The sitemap would be over 50 MB.", { fix: "Split the list." });
  const facts = [count(entries.length, "address", "addresses")];
  if (lines.length > entries.length) facts.push(`${count(lines.length - entries.length, "repeat")} left out`);
  if (hosts.size > 1) facts.push(`Warning: ${hosts.size} different sites. One sitemap should cover one site`);
  return textOutput(xml, facts);
}

export const run: RunTool = (inputs) => {
  const value = (id: string) => String(inputs[id] ?? "");
  const mode = value("mode") || "robots";
  if (value("urls").length > 5_000_000 || value("robots").length > 512_000)
    throw new ToolError("too_large", "This is too large.", { fix: "A robots.txt is read only up to 500 KB." });
  if (mode === "sitemap") return sitemap(value("urls"));
  const robots = value("robots");
  if (!robots.trim()) throw bad("The robots.txt is empty.", "Write at least a User-agent line and a rule.");
  const parsed = parseRobots(robots);
  if (mode === "check")
    return textOutput(parsed.problems.join("\n"), [count(parsed.groups.length, "group"), count(parsed.problems.length, "remark")]);
  const path = value("path").trim();
  if (!path) throw bad("There is no path to test.", "Write a path such as /shop/cart.");
  let target = path;
  if (/^https?:\/\//i.test(path)) {
    try {
      const url = new URL(path);
      target = url.pathname + url.search;
    } catch {
      throw bad("That address cannot be read.", "Write a path such as /shop/cart.");
    }
  } else if (!path.startsWith("/")) target = `/${path}`;
  const agent = value("agent").trim() || "*";
  const result = testPath(parsed, agent, target);
  const why = result.rule
    ? `Line ${result.rule.line}: ${result.rule.allow ? "Allow" : "Disallow"}: ${result.rule.path}`
    : result.group
      ? "No rule matches"
      : "No group applies to this crawler";
  return textOutput(`${result.allowed ? "Allowed" : "Blocked"}: ${target}`, [why, result.group ? `Group: ${result.group}` : "No group"]);
};
