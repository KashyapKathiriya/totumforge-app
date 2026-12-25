export interface Hit {
  line: number;
  kind: string;
  /** The secret itself, which is never written out in full. */
  value: string;
  sure: "likely" | "possible";
  note?: string;
}

const PATTERNS: [kind: string, pattern: RegExp, note?: string][] = [
  ["Private key", /-----BEGIN (?:RSA |EC |DSA |OPENSSH |ENCRYPTED |PGP )?PRIVATE KEY(?: BLOCK)?-----/g],
  ["AWS access key ID", /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g, "The ID alone is not enough to sign in: look for its secret key nearby."],
  ["GitHub token", /\b(?:gh[pousr]_[A-Za-z0-9]{36,255}|github_pat_\w{60,255})\b/g],
  ["GitLab token", /\bglpat-[\w-]{20,}/g],
  ["Slack token", /\bxox[abeoprs]-[A-Za-z0-9-]{10,}/g],
  ["Slack webhook", /https:\/\/hooks\.slack\.com\/services\/T\w+\/B\w+\/\w+/g],
  ["Stripe live key", /\b[sr]k_live_[A-Za-z0-9]{16,}/g],
  ["Stripe test key", /\b[sr]k_test_[A-Za-z0-9]{16,}/g, "Test mode only, but it should still not be shared."],
  ["Google API key", /\bAIza[\w-]{35}/g, "Some Google keys are meant to be public if they are restricted."],
  ["Anthropic API key", /\bsk-ant-[\w-]{20,}/g],
  ["OpenAI API key", /\bsk-(?!ant-)(?:proj-|svcacct-)?[\w-]{32,}/g],
  ["npm token", /\bnpm_[A-Za-z0-9]{36}\b/g],
  ["SendGrid key", /\bSG\.[\w-]{22}\.[\w-]{43}\b/g],
  ["Twilio API key", /\bSK[0-9a-f]{32}\b/g],
  ["JSON Web Token", /\beyJ[\w-]{8,}\.eyJ[\w-]{4,}\.[\w-]{8,}/g, "Check whether it has expired."],
  ["Password in a link", /\b[a-z][a-z0-9+.-]{1,20}:\/\/[^\s/:@"']{1,100}:([^\s/@"']{1,200})@[\w.-]+/gi],
];
// A name that suggests a secret, then a quoted or bare value.
const ASSIGNED =
  /(?:password|passwd|pwd|secret|token|api[_-]?key|access[_-]?key|private[_-]?key|client[_-]?secret|auth)[\w.-]{0,30}["']?\s*(?::=|=>|[:=])\s*(?:"([^"\n]{6,200})"|'([^'\n]{6,200})'|([^\s"',;]{8,200}))/gi;
const PLACEHOLDER = /^(\$\{?|%|\{\{|<)|x{4,}|\*{4,}|example|changeme|placeholder|your[_-]|dummy|redacted|^(true|false|null|none|undefined)$/i;
const CODE = /^(process\.env|import\.meta|os\.environ|env\.|config\.|this\.|self\.)|[()[\]{}]/;

/** Bits of surprise in each character. */
export function entropy(text: string): number {
  const counts = new Map<string, number>();
  for (const c of text) counts.set(c, (counts.get(c) ?? 0) + 1);
  return [...counts.values()].reduce((sum, n) => sum - (n / text.length) * Math.log2(n / text.length), 0);
}

export function scan(text: string, useEntropy: boolean): Hit[] {
  const hits: Hit[] = [];
  const lines = text.split("\n");
  for (let i = 0; i < lines.length && hits.length < 1000; i++) {
    // Very long lines, as in minified code, are read in overlapping pieces.
    for (let start = 0; start < lines[i].length && hits.length < 1000; start += 4000) {
      const line = lines[i].slice(start, start + 4500);
      const taken: [number, number][] = [];
      const add = (at: number, length: number, hit: Omit<Hit, "line">) => {
        // A match that starts in the overlap is found again by the next piece.
        if (at >= 4000 || taken.some(([a, b]) => at < b && at + length > a)) return;
        taken.push([at, at + length]);
        hits.push({ line: i + 1, ...hit });
      };
      for (const [kind, pattern, note] of PATTERNS)
        for (const match of line.matchAll(pattern)) {
          const value = match[1] ?? match[0];
          const fake = PLACEHOLDER.test(value) || /EXAMPLE/.test(match[0]);
          add(match.index, match[0].length, {
            kind,
            value: kind === "Private key" ? "" : value,
            sure: fake ? "possible" : "likely",
            note: fake ? "Looks like a documentation placeholder." : note,
          });
        }
      for (const match of line.matchAll(ASSIGNED)) {
        const bare = match[3];
        const value = match[1] ?? match[2] ?? bare;
        if (PLACEHOLDER.test(value) || (bare && CODE.test(bare))) continue;
        const random = entropy(value);
        if (random < 2.5) continue;
        add(match.index + match[0].indexOf(value), value.length, {
          kind: "Value given a secret’s name",
          value,
          sure: "possible",
          note: "Found by its name. It may be a label or a test value.",
        });
      }
      if (!useEntropy) continue;
      for (const match of line.matchAll(/[A-Za-z0-9+/_=-]{24,200}/g)) {
        const value = match[0];
        // Hashes, IDs and paths are random-looking too, so hex and words are left alone.
        if (!/\d/.test(value) || !/[a-z]/.test(value) || !/[A-Z]/.test(value) || value.split("/").length > 2) continue;
        if (entropy(value) < 4.2 || PLACEHOLDER.test(value) || /sha(256|384|512)-$/.test(line.slice(0, match.index))) continue;
        add(match.index, value.length, {
          kind: "Random-looking text",
          value,
          sure: "possible",
          note: "Could be a hash, an ID or encoded data.",
        });
      }
    }
  }
  return hits;
}
