export interface Rule {
  allow: boolean;
  path: string;
  line: number;
}
export interface Group {
  agents: string[];
  rules: Rule[];
}
export interface Robots {
  groups: Group[];
  sitemaps: string[];
  problems: string[];
}

export function parseRobots(text: string): Robots {
  const robots: Robots = { groups: [], sitemaps: [], problems: [] };
  let group: Group | null = null;
  let collecting = false;
  text
    .replace(/^\uFEFF/, "")
    .split(/\r\n?|\n/)
    .forEach((raw, i) => {
      const line = raw.replace(/#.*/, "").trim();
      if (!line) return;
      const report = (what: string) => robots.problems.push(`Line ${i + 1}: ${what}`);
      const at = line.indexOf(":");
      if (at < 0) return report("has no colon, so crawlers skip it");
      const key = line.slice(0, at).trim().toLowerCase();
      const value = line.slice(at + 1).trim();
      if (key === "user-agent") {
        if (!value) return report("names no crawler");
        if (!group || !collecting) robots.groups.push((group = { agents: [], rules: [] }));
        collecting = true;
        group.agents.push(value.toLowerCase());
      } else if (key === "allow" || key === "disallow") {
        collecting = false;
        if (!group) return report("comes before any User-agent, so it applies to nobody");
        // An empty value matches nothing.
        if (!value) return;
        if (!value.startsWith("/") && !value.startsWith("*")) report("a path should start with /");
        group.rules.push({ allow: key === "allow", path: value, line: i + 1 });
      } else if (key === "sitemap") {
        if (!/^https?:\/\/\S+$/i.test(value)) report("a sitemap needs a full address");
        robots.sitemaps.push(value);
      } else if (key === "crawl-delay") {
        collecting = false;
        if (!/^\d+(\.\d+)?$/.test(value)) report("the delay is not a number");
        report("Crawl-delay is not in the standard, and Google ignores it");
      } else report(`"${line.slice(0, at).trim()}" is not a known field`);
    });
  return robots;
}

/** Percent-escapes are compared in one spelling: letters and digits plain, the rest in capitals. */
const normalize = (path: string) =>
  path
    .replace(/[^\x00-\x7f]+/g, (run) => encodeURIComponent(run))
    .replace(/%([\da-f]{2})/gi, (_, code: string) => {
      const char = String.fromCharCode(parseInt(code, 16));
      return /[A-Za-z0-9._~-]/.test(char) ? char : `%${code.toUpperCase()}`;
    });

/** "*" is any run of characters and a final "$" is the end. Written without a regular expression, so no rule can stall it. */
function matches(rule: string, path: string): boolean {
  const anchored = rule.endsWith("$");
  const parts = (anchored ? rule.slice(0, -1) : rule).split("*");
  if (!path.startsWith(parts[0])) return false;
  let at = parts[0].length;
  if (parts.length === 1) return !anchored || at === path.length;
  for (const part of parts.slice(1, -1)) {
    const found = path.indexOf(part, at);
    if (found < 0) return false;
    at = found + part.length;
  }
  const last = parts[parts.length - 1];
  return anchored ? path.length - last.length >= at && path.endsWith(last) : path.indexOf(last, at) >= 0;
}

/** Crawlers named by a user-agent string: "googlebot" from "Mozilla/5.0 (compatible; Googlebot/2.1)". */
const tokensOf = (agent: string) => agent.split(/[\s;,()+]+/).map((word) => word.replace(/\/.*$/, ""));

/** RFC 9309: the groups that name the crawler, or else "*". The longest matching rule wins, and Allow wins a tie. */
export function testPath(robots: Robots, agent: string, path: string): { allowed: boolean; rule?: Rule; group: string } {
  const wanted = agent.trim().toLowerCase();
  let token = wanted;
  let groups = robots.groups.filter((g) => g.agents.includes(token));
  if (!groups.length) {
    const named = robots.groups.flatMap((g) => g.agents).find((name) => name !== "*" && tokensOf(wanted).includes(name.replace(/\/.*$/, "")));
    if (named) {
      token = named;
      groups = robots.groups.filter((g) => g.agents.includes(named));
    }
  }
  if (!groups.length) {
    token = "*";
    groups = robots.groups.filter((g) => g.agents.includes("*"));
  }
  const group = groups.length ? token : "";
  const target = normalize(path);
  if (target === "/robots.txt") return { allowed: true, group };
  let best: Rule | undefined;
  for (const rule of groups.flatMap((g) => g.rules)) {
    if (!matches(normalize(rule.path), target)) continue;
    const longer = !best || normalize(rule.path).length - normalize(best.path).length;
    if (longer === true || longer > 0 || (longer === 0 && rule.allow)) best = rule;
  }
  return { allowed: best ? best.allow : true, rule: best, group };
}
