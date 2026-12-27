import { ToolError, type RunTool } from "../../core/contract";
import { count, textOutput } from "../../core/text";
import { COMPANY_WORDS, LOCALES, WORDS, type Locale } from "./locales";

type Cell = string | number | boolean;
interface Person {
  first: string;
  last: string;
  city: string;
}
interface Draw {
  row: number;
  person: Person;
  locale: Locale;
  below: (limit: number) => number;
  any: <T>(items: T[]) => T;
}
type Field = { name: string; make: (draw: Draw) => Cell };

const bad = (message: string, fix: string) => new ToolError("invalid_input", message, { fix });
const HELP = "Write name:type pairs, such as id:id, name:name, born:date(1970-01-01..2005-12-31).";

/** The same seed gives the same rows on every machine (mulberry32, seeded with an FNV-1a hash). */
function generator(seed: string) {
  let state = 2166136261;
  for (const c of seed) state = Math.imul(state ^ c.codePointAt(0)!, 16777619);
  return (limit: number) => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return Math.floor((((t ^ (t >>> 14)) >>> 0) / 2 ** 32) * limit);
  };
}

/** Splits at commas outside brackets. */
function parts(schema: string): string[] {
  const found = [""];
  let depth = 0;
  for (const c of schema) {
    if (c === "(") depth++;
    if (c === ")") depth--;
    if (c === "," && depth === 0) found.push("");
    else found[found.length - 1] += c;
  }
  return found.map((part) => part.trim()).filter(Boolean);
}

const ascii = (name: string) =>
  name
    .toLowerCase()
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss")
    .normalize("NFD")
    .replace(/[^a-z]/g, "");

function span(argument: string, fallback: [string, string], read: (text: string) => number): [number, number] {
  const ends = argument ? argument.split("..") : fallback;
  const [low, high] = ends.map((end) => read(end.trim()));
  if (ends.length !== 2 || !Number.isFinite(low) || !Number.isFinite(high) || low > high || high - low >= 2 ** 48)
    throw bad(`“${argument.slice(0, 40)}” is not a range.`, "Write the lowest and highest value, such as 1..100.");
  return [low, high];
}
const day = (text: string) => {
  const time = /^\d{4}-\d\d-\d\d$/.test(text) ? Date.parse(`${text}T00:00:00Z`) : NaN;
  return new Date(time || 0).toISOString().startsWith(text) ? time : NaN;
};
const whole = (text: string) => (/^-?\d+$/.test(text) ? Number(text) : NaN);
const decimal = (text: string) => (/^-?\d+(\.\d+)?$/.test(text) ? Number(text) : NaN);
const DAY = 86_400_000;
const hex = (draw: Draw, length: number) => Array.from({ length }, () => draw.below(16).toString(16)).join("");

function field(source: string): Field {
  const shape = /^([^:()]+?)\s*(?::\s*([a-z]+)\s*(?:\((.*)\))?)?$/is.exec(source);
  if (!shape) throw bad(`“${source.slice(0, 40)}” could not be read.`, HELP);
  const [, name, written, argument = ""] = shape;
  const type = (written ?? name).toLowerCase();
  const made = (make: Field["make"]): Field => ({ name, make });

  switch (type) {
    case "id": {
      const start = argument ? whole(argument.trim()) : 1;
      if (!Number.isSafeInteger(start)) throw bad("An id starts at a whole number.", "Write id or id(1000).");
      return made((d) => start + d.row);
    }
    case "uuid":
      return made((d) => `${hex(d, 8)}-${hex(d, 4)}-4${hex(d, 3)}-${"89ab"[d.below(4)]}${hex(d, 3)}-${hex(d, 12)}`);
    case "name":
      return made((d) => `${d.person.first} ${d.person.last}`);
    case "first":
      return made((d) => d.person.first);
    case "last":
      return made((d) => d.person.last);
    case "email":
      // These domains are reserved for examples, so no mail can reach a real person.
      return made((d) => `${ascii(d.person.first)}.${ascii(d.person.last)}${d.row + 1}@example.${d.any(["com", "net", "org"])}`);
    case "phone":
      return made((d) => d.any(d.locale.phones).replace(/#/g, () => String(d.below(10))));
    case "city":
      return made((d) => d.person.city);
    case "country":
      return made((d) => d.locale.country);
    case "company":
      return made((d) => `${d.any(COMPANY_WORDS)} ${d.any(d.locale.companyEnds)}`);
    case "date":
    case "datetime": {
      const [low, high] = span(argument, ["2020-01-01", "2025-12-31"], day);
      const days = (high - low) / DAY + 1;
      return made((d) => {
        const date = new Date(low + d.below(days) * DAY + (type === "date" ? 0 : d.below(86_400) * 1000));
        return date.toISOString().slice(0, type === "date" ? 10 : 19) + (type === "date" ? "" : "Z");
      });
    }
    case "int": {
      const [low, high] = span(argument, ["1", "100"], whole);
      return made((d) => low + d.below(high - low + 1));
    }
    case "float":
    case "price": {
      const [low, high] = span(argument, type === "price" ? ["1", "500"] : ["0", "1"], decimal);
      if (Math.abs(low) > 1e12 || Math.abs(high) > 1e12) throw bad("That range is too wide.", "Stay within a trillion.");
      // Two decimals, or as many as the range is written with, so that no value falls outside it.
      const places = Math.min(6, Math.max(2, ...argument.split("..").map((end) => end.trim().split(".")[1]?.length ?? 0)));
      const [scale, first] = [10 ** places, Math.ceil(Number((low * 10 ** places).toFixed(3)))];
      const steps = Math.floor(Number((high * scale).toFixed(3))) - first;
      if (steps < 0) throw bad("That range is too narrow.", "Write the ends with up to six decimals.");
      return made((d) => (first + d.below(steps + 1)) / scale);
    }
    case "bool":
      return made((d) => d.below(2) === 1);
    case "word":
      return made((d) => d.any(WORDS));
    case "sentence":
      return made((d) => {
        const text = Array.from({ length: 5 + d.below(6) }, () => d.any(WORDS)).join(" ");
        return `${text[0].toUpperCase()}${text.slice(1)}.`;
      });
    case "pick": {
      const choices = argument
        .split("|")
        .map((choice) => choice.trim())
        .filter(Boolean);
      if (!choices.length) throw bad("pick needs something to pick from.", "Write pick(red|green|blue).");
      return made((d) => d.any(choices));
    }
    default:
      throw bad(
        `There is no type called “${type.slice(0, 30)}”.`,
        "Use id, uuid, name, first, last, email, phone, city, country, company, date, datetime, int, float, price, bool, word, sentence or pick(a|b).",
      );
  }
}

const csvCell = (value: Cell) => (typeof value === "string" && /[",\n\r]|^\s|\s$/.test(value) ? `"${value.replace(/"/g, '""')}"` : String(value));
const sqlName = (name: string) => `"${name.replace(/"/g, '""')}"`;
const sqlValue = (value: Cell) =>
  typeof value === "string" ? `'${value.replace(/'/g, "''")}'` : typeof value === "boolean" ? (value ? "TRUE" : "FALSE") : String(value);

export const run: RunTool = (_, options, { signal }) => {
  const schema = String(options.schema);
  if (schema.length > 4000) throw new ToolError("too_large", "The schema is too long.", { fix: "Use up to 50 fields." });
  const fields = parts(schema).map(field);
  if (!fields.length) throw bad("The schema is empty.", HELP);
  if (fields.length > 50) throw new ToolError("too_large", "That is too many fields.", { fix: "Use up to 50 fields." });
  if (new Set(fields.map((f) => f.name)).size !== fields.length) throw bad("Two fields have the same name.", "Give each field its own name.");
  const total = Number(options.rows);
  if (total * fields.length > 200_000) throw new ToolError("too_large", "That is too much data at once.", { fix: "Ask for fewer rows or fields." });

  const locale = LOCALES[String(options.locale)];
  const below = generator(String(options.seed));
  const any = <T>(items: T[]) => items[below(items.length)];
  const rows: Cell[][] = [];
  for (let row = 0; row < total; row++) {
    signal.throwIfAborted();
    const person = { first: any(locale.first), last: any(locale.last), city: any(locale.cities) };
    rows.push(fields.map((f) => f.make({ row, person, locale, below, any })));
  }

  const names = fields.map((f) => f.name);
  let value: string;
  if (options.format === "json")
    value = JSON.stringify(
      rows.map((row) => Object.fromEntries(row.map((cell, i) => [names[i], cell]))),
      null,
      2,
    );
  else if (options.format === "sql") {
    const table = sqlName(String(options.table).trim() || "mock_data");
    const head = `INSERT INTO ${table} (${names.map(sqlName).join(", ")}) VALUES`;
    const statements: string[] = [];
    // Some databases refuse more than 1,000 rows in one statement.
    for (let at = 0; at < rows.length; at += 500) {
      const values = rows.slice(at, at + 500).map((row) => `  (${row.map(sqlValue).join(", ")})`);
      statements.push(`${head}\n${values.join(",\n")};`);
    }
    value = statements.join("\n\n");
  } else value = [names, ...rows].map((row) => row.map(csvCell).join(",")).join("\n");
  return textOutput(
    value,
    [count(total, "row"), count(fields.length, "column"), `Seed ${String(options.seed)}`],
    options.format === "json" ? "json" : "plain",
  );
};
