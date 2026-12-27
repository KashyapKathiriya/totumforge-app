/** Matching as `man gitignore` describes it, without regular expressions that could backtrack for ever. */

export interface Rule {
  text: string;
  keep: boolean;
  folderOnly: boolean;
  segments: string[];
}

export function parseRule(line: string): Rule | null {
  // Trailing spaces count only when escaped.
  let body = line.replace(/\r$/, "");
  while (body.endsWith(" ") && !body.endsWith("\\ ")) body = body.slice(0, -1);
  if (!body || body.startsWith("#")) return null;
  const text = body;
  const keep = body.startsWith("!");
  if (keep) body = body.slice(1);
  const folderOnly = body.endsWith("/");
  if (folderOnly) body = body.slice(0, -1);
  // A slash at the start or in the middle ties the rule to the top folder.
  const rooted = body.includes("/");
  if (body.startsWith("/")) body = body.slice(1);
  if (!body) return null;
  const segments = body.split("/");
  return { text, keep, folderOnly, segments: rooted ? segments : ["**", ...segments] };
}

/** The named sets that may stand inside [ ], such as [[:digit:]]. */
const CLASSES: Record<string, [string, string][]> = {
  digit: [["0", "9"]],
  lower: [["a", "z"]],
  upper: [["A", "Z"]],
  alpha: [["a", "z"], ["A", "Z"]],
  alnum: [["a", "z"], ["A", "Z"], ["0", "9"]],
  xdigit: [["a", "f"], ["A", "F"], ["0", "9"]],
  space: [["\t", "\r"], [" ", " "]],
  blank: [["\t", "\t"], [" ", " "]],
  punct: [["!", "/"], [":", "@"], ["[", "`"], ["{", "~"]],
};

type Token = (char: string) => boolean;

/** "*" is null. Everything else takes one character. */
function tokens(pattern: string): (Token | null)[] {
  const out: (Token | null)[] = [];
  for (let i = 0; i < pattern.length; i++) {
    let char = pattern[i];
    if (char === "*") {
      if (out.at(-1) !== null) out.push(null);
      continue;
    }
    if (char === "?") {
      out.push(() => true);
      continue;
    }
    if (char === "[") {
      let j = i + 1;
      const not = pattern[j] === "!" || pattern[j] === "^";
      if (not) j++;
      const ranges: [string, string][] = [];
      // A "]" straight after the opening is a character of the set.
      for (let first = true; j < pattern.length && (first || pattern[j] !== "]"); first = false, j++) {
        const named = /^\[:([a-z]+):\]/.exec(pattern.slice(j));
        if (named && Object.hasOwn(CLASSES, named[1])) {
          ranges.push(...CLASSES[named[1]]);
          j += named[0].length - 1;
          continue;
        }
        if (pattern[j] === "\\") j++;
        const low = pattern[j];
        if (pattern[j + 1] === "-" && j + 2 < pattern.length && pattern[j + 2] !== "]") {
          ranges.push([low, pattern[j + 2]]);
          j += 2;
        } else ranges.push([low, low]);
      }
      if (pattern[j] === "]") {
        out.push((c) => ranges.some(([low, high]) => c >= low && c <= high) !== not);
        i = j;
        continue;
      }
    }
    if (char === "\\" && i + 1 < pattern.length) char = pattern[++i];
    out.push((c) => c === char);
  }
  return out;
}

/** Wildcard matching that only ever goes back to the latest star. */
function glob<P, T>(pattern: P[], items: T[], isStar: (p: P) => boolean, one: (p: P, item: T) => boolean): boolean {
  let p = 0;
  let i = 0;
  let star = -1;
  let from = 0;
  while (i < items.length) {
    if (p < pattern.length && isStar(pattern[p])) {
      star = p++;
      from = i;
    } else if (p < pattern.length && one(pattern[p], items[i])) {
      p++;
      i++;
    } else if (star >= 0) {
      p = star + 1;
      i = ++from;
    } else return false;
  }
  while (p < pattern.length && isStar(pattern[p])) p++;
  return p === pattern.length;
}

const name = (pattern: string, text: string) =>
  glob(
    tokens(pattern),
    [...text],
    (token) => token === null,
    (token, char) => token !== null && token(char),
  );

function fits(rule: Rule, parts: string[]): boolean {
  // A trailing "**" means everything inside, but not the folder itself.
  const segments = rule.segments.at(-1) === "**" && rule.segments.length > 1 ? [...rule.segments, "*"] : rule.segments;
  return glob(segments, parts, (segment) => segment === "**", name);
}

/** The rule that decides a path, or null. A file inside an ignored folder cannot be taken back. */
export function decide(rules: Rule[], path: string): Rule | null {
  const folder = path.endsWith("/");
  const parts = path
    .replace(/^(\.\/|\/)+/, "")
    .split("/")
    .filter(Boolean);
  let last: Rule | null = null;
  for (let depth = 1; depth <= parts.length; depth++) {
    const isFolder = depth < parts.length || folder;
    const here = parts.slice(0, depth);
    last = rules.findLast((rule) => (!rule.folderOnly || isFolder) && fits(rule, here)) ?? null;
    if (last && !last.keep) return last;
  }
  return last;
}
