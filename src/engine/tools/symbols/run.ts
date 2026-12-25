import { ToolError, type RunTool } from "../../core/contract";
import { CODES } from "../../core/html-names";
import { count } from "../../core/text";
import { SYMBOLS } from "./data";

const NAMES = new Map([...CODES].map(([name, code]) => [code, name]));
const ALL = SYMBOLS.trim()
  .split("\n")
  .map((line) => {
    const [hex, name, extra, group] = line.split("|");
    const code = parseInt(hex, 16);
    return { code, name, group, words: name.split(/[ -]/), extra: extra ? extra.split(" ") : [] };
  });

const codeText = (code: number) => `U+${code.toString(16).toUpperCase().padStart(4, "0")}`;
/** Some older symbols are drawn as plain text unless they are asked to be emoji. */
const character = (code: number, group: string) => {
  const c = String.fromCodePoint(code);
  return group === "emoji" && /\p{Emoji}/u.test(c) && !/\p{Emoji_Presentation}/u.test(c) ? `${c}\uFE0F` : c;
};

function score(item: (typeof ALL)[number], term: string): number {
  if (item.extra.includes(term)) return 6;
  if (item.words.includes(term)) return 5;
  if (NAMES.get(item.code)?.toLowerCase() === term) return 5;
  if (item.group.split(" ").includes(term)) return 3;
  if (item.words.some((w) => w.startsWith(term)) || item.extra.some((w) => w.startsWith(term))) return 2;
  return term.length > 3 && item.name.includes(term) ? 1 : 0;
}

export const run: RunTool = (inputs, options) => {
  const query = String(inputs.query ?? "").trim();
  if (!query) throw new ToolError("invalid_input", "There is nothing to search for.", { fix: "Type a word such as arrow, euro or heart." });
  if (query.length > 100) throw new ToolError("too_large", "That search is too long.", { fix: "Use one or two words." });
  const limit = Number(options.limit);

  let found: typeof ALL;
  const point = /^(?:u\+|0x|&#x)([\da-f]{2,6});?$/i.exec(query) ?? /^&#(\d{2,7});?$/.exec(query);
  const entity = /^&([a-z]+\d*);$/i.exec(query);
  const code = point
    ? parseInt(point[1], query.startsWith("&#") && !/^&#x/i.test(query) ? 10 : 16)
    : entity
      ? CODES.get(entity[1])
      : [...query.replace(/\uFE0F/g, "")].length === 1 && !/[a-z\d]/i.test(query)
        ? query.codePointAt(0)
        : undefined;
  if (code !== undefined) found = ALL.filter((item) => item.code === code);
  else {
    const terms = query
      .toLowerCase()
      .split(/[\s,_]+/)
      .filter(Boolean);
    found = ALL.map((item, order) => {
      const each = terms.map((term) => score(item, term));
      return { item, order, points: each.every(Boolean) ? each.reduce((a, b) => a + b, 0) : 0 };
    })
      .filter((hit) => hit.points)
      // A shorter name is closer to the plain thing that was asked for.
      .sort((a, b) => b.points - a.points || a.item.words.length - b.item.words.length || a.order - b.order)
      .map((hit) => hit.item);
  }
  if (!found.length)
    throw new ToolError("invalid_input", `No symbol matches “${query.slice(0, 40)}”.`, {
      fix: "Try a simpler word, such as arrow, star, face or dash.",
    });

  const rows = found.slice(0, limit).map((item) => {
    const char = character(item.code, item.group);
    const named = NAMES.get(item.code);
    const entityText = named ? `&${named};` : `&#x${item.code.toString(16).toUpperCase()};`;
    const value = options.copy === "entity" ? entityText : options.copy === "code" ? codeText(item.code) : char;
    return { label: `${char}  ${item.name}`, value, note: options.copy === "code" ? entityText : codeText(item.code) };
  });
  const facts = [count(found.length, "match", "matches")];
  if (found.length > rows.length) facts.push(`${rows.length} shown`);
  return { kind: "record", rows, facts };
};
