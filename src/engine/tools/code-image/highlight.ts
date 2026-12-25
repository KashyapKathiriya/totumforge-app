export type Kind = "plain" | "comment" | "string" | "number" | "keyword" | "call";
export interface Token {
  text: string;
  kind: Kind;
}

interface Language {
  line?: string[];
  block?: [string, string][];
  quotes: string;
  keywords: string;
  anyCase?: boolean;
}

const C_BLOCK: [string, string][] = [["/*", "*/"]];
const JS =
  "const let var function return if else for while do switch case break continue new class extends import export from default async await try catch finally throw typeof instanceof in of this super null undefined true false void delete yield static get set interface type enum implements readonly public private protected as";
const LANGUAGES: Record<string, Language> = {
  javascript: { line: ["//"], block: C_BLOCK, quotes: "\"'`", keywords: JS },
  python: {
    line: ["#"],
    block: [
      ['"""', '"""'],
      ["'''", "'''"],
    ],
    quotes: "\"'",
    keywords:
      "and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield True False None self match case",
  },
  shell: {
    line: ["#"],
    quotes: "\"'",
    keywords: "if then else elif fi for in do done while until case esac function return export local echo cd exit set source sudo",
  },
  sql: {
    line: ["--"],
    block: C_BLOCK,
    quotes: "\"'`",
    anyCase: true,
    keywords:
      "select from where and or not null is in like between join left right inner outer full cross on group by order having limit offset insert into values update set delete create table view index drop alter add primary key foreign references distinct as union all exists case when then else end asc desc with returning true false",
  },
  c: {
    line: ["//"],
    block: C_BLOCK,
    quotes: "\"'",
    keywords:
      "auto bool break case catch char class const constexpr continue default delete do double else enum extern false final float for goto if import inline int long namespace new null nullptr package private protected public return short signed sizeof static struct super switch template this throw throws true try typedef union unsigned using var virtual void volatile while interface implements extends abstract string override",
  },
  go: {
    line: ["//"],
    block: C_BLOCK,
    quotes: "\"'`",
    keywords:
      "break case chan const continue default defer else fallthrough for func go goto if import interface map package range return select struct switch type var nil true false string int error bool byte",
  },
  rust: {
    line: ["//"],
    block: C_BLOCK,
    // A single quote also starts a lifetime, so it is left alone.
    quotes: '"',
    keywords:
      "as async await break const continue crate dyn else enum extern false fn for if impl in let loop match mod move mut pub ref return self Self static struct super trait true type unsafe use where while",
  },
  css: { block: C_BLOCK, quotes: "\"'", keywords: "important and not only from to" },
  json: { quotes: '"', keywords: "true false null" },
  html: { block: [["<!--", "-->"]], quotes: "\"'", keywords: "" },
  plain: { quotes: "", keywords: "" },
};

export function guessLanguage(code: string): string {
  const start = code.trimStart();
  if (/^[[{]/.test(start) && /"[^"\n]*"\s*:/.test(code)) return "json";
  if (/^</.test(start)) return "html";
  if (/^#!.*\b(ba|z)?sh\b|^\$ /m.test(code)) return "shell";
  if (/^\s*(select|insert into|update \w+ set|create table|with \w+ as)\b/i.test(code)) return "sql";
  if (/^\s*(def \w+\(.*\).*:|from [\w.]+ import |elif )/m.test(code)) return "python";
  if (/^package \w+$|^func /m.test(code)) return "go";
  if (/\bfn \w+|\blet mut /.test(code)) return "rust";
  if (/#include\s*[<"]|\bpublic (static |final )?(class|void)\b/.test(code)) return "c";
  if (/^[^{}\n]+\{\s*\n\s+[\w-]+\s*:[^\n]+;/m.test(code) && !/\b(const|function|let)\b/.test(code)) return "css";
  return "javascript";
}

/** Colors code by comments, strings, numbers and keywords. It does not parse the language. */
export function highlight(code: string, name: string): Token[][] {
  const language = LANGUAGES[name] ?? LANGUAGES.plain;
  const words = new Set(language.keywords.split(" ").filter(Boolean));
  const lines: Token[][] = [[]];
  const add = (text: string, kind: Kind) => {
    text.split("\n").forEach((part, i) => {
      if (i) lines.push([]);
      if (!part) return;
      const line = lines[lines.length - 1];
      const last = line[line.length - 1];
      if (last && last.kind === kind) last.text += part;
      else line.push({ text: part, kind });
    });
  };
  const until = (end: string, from: number) => {
    const at = code.indexOf(end, from);
    return at < 0 ? code.length : at + end.length;
  };
  let at = 0;
  let inTag = false;
  const word = name === "css" || name === "html" ? /[\p{L}_$@-][\p{L}\p{N}_$-]*/uy : /[\p{L}_$][\p{L}\p{N}_$]*/uy;
  const number = /(?:0x[\da-f_]+|#[\da-f]{3,8}\b|\d[\d_]*(?:\.\d+)?(?:e[+-]?\d+)?)[a-z%]*/iy;
  while (at < code.length) {
    const block = language.block?.find(([open]) => code.startsWith(open, at));
    if (block) {
      const end = until(block[1], at + block[0].length);
      add(code.slice(at, end), block[0] === '"""' || block[0] === "'''" ? "string" : "comment");
      at = end;
      continue;
    }
    // A "#" or "//" in the middle of a word, as in $# or a web address, does not start a comment.
    if (language.line?.some((mark) => code.startsWith(mark, at)) && !(name === "shell" && /[^\s;]/.test(code[at - 1] ?? " "))) {
      const end = code.indexOf("\n", at);
      add(code.slice(at, end < 0 ? code.length : end), "comment");
      at = end < 0 ? code.length : end;
      continue;
    }
    const char = code[at];
    if (name === "html") {
      const tag = /<\/?[\w:-]+|<!\w+/y;
      tag.lastIndex = at;
      const found = tag.exec(code);
      if (found) {
        add(found[0], "keyword");
        at = tag.lastIndex;
        inTag = true;
        continue;
      }
      if (inTag && (char === ">" || code.startsWith("/>", at))) {
        add(char === ">" ? ">" : "/>", "keyword");
        at += char === ">" ? 1 : 2;
        inTag = false;
        continue;
      }
      if (!inTag) {
        add(char, "plain");
        at++;
        continue;
      }
    }
    if (language.quotes.includes(char)) {
      let end = at + 1;
      while (end < code.length && code[end] !== char && (char === "`" || code[end] !== "\n")) end += code[end] === "\\" ? 2 : 1;
      end = Math.min(code.length, end + (code[end] === char ? 1 : 0));
      add(code.slice(at, end), "string");
      at = end;
      continue;
    }
    number.lastIndex = at;
    const digits = language.quotes && number.exec(code);
    if (digits && !/[\p{L}\p{N}_]/u.test(code[at - 1] ?? "")) {
      add(digits[0], "number");
      at += digits[0].length;
      continue;
    }
    word.lastIndex = at;
    const found = word.exec(code);
    if (found) {
      const text = found[0];
      const keyword = words.has(language.anyCase ? text.toLowerCase() : text);
      add(text, keyword ? "keyword" : language.quotes && code[word.lastIndex] === "(" ? "call" : "plain");
      at = word.lastIndex;
      continue;
    }
    const full = String.fromCodePoint(code.codePointAt(at)!);
    add(full, "plain");
    at += full.length;
  }
  return lines;
}
