import { ToolError, type OptionValues } from "../../core/contract";
import { safeName } from "../../core/files";
import { uniqueNames } from "../../core/safe-path";

export interface Source {
  name: string;
  /** When the photo was taken, if the file says so. */
  taken?: string;
}

const invalid = (message: string, fix: string) => new ToolError("invalid_input", message, { fix });

/** A repeat of a group that repeats can take forever on the wrong name. */
const RISKY = /\([^)]*[+*}][^)]*\)\s*[+*{]/;

function finder(options: OptionValues): ((name: string) => string) | null {
  const find = String(options.find);
  if (!find) return null;
  if (find.length > 200) throw invalid("The search is too long.", "Use up to 200 characters.");
  const flags = options.matchCase ? "g" : "gi";
  if (!options.regex) {
    const plain = new RegExp(find.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), flags);
    return (name) => name.replace(plain, () => String(options.replace));
  }
  if (RISKY.test(find)) throw invalid("This pattern could run for a very long time.", "Do not repeat a group that already repeats.");
  let pattern: RegExp;
  try {
    pattern = new RegExp(find, `${flags}u`);
  } catch (error) {
    throw new ToolError("invalid_input", "The regular expression is not valid.", {
      fix: "Check brackets and backslashes.",
      details: error instanceof Error ? error.message : undefined,
    });
  }
  return (name) => name.replace(pattern, String(options.replace));
}

const CASES: Record<string, (text: string) => string> = {
  keep: (t) => t,
  lower: (t) => t.toLowerCase(),
  upper: (t) => t.toUpperCase(),
  title: (t) => t.toLowerCase().replace(/(^|[\s_.-])(\p{L})/gu, (_, gap: string, letter: string) => gap + letter.toUpperCase()),
  kebab: (t) =>
    t
      .trim()
      .toLowerCase()
      .replace(/[\s_]+/g, "-"),
  snake: (t) =>
    t
      .trim()
      .toLowerCase()
      .replace(/[\s-]+/g, "_"),
};

/** New names in the order of the files. No two are the same. */
export function newNames(sources: Source[], options: OptionValues, today: string): string[] {
  const replace = finder(options);
  const unique = uniqueNames();
  const pattern = String(options.pattern).trim() || "{name}";
  const unknown = /\{(?!(name|ext|n|date|taken)\})[^}]*\}/.exec(pattern);
  if (unknown) throw invalid(`“${unknown[0]}” is not a tag.`, "Use {name}, {n}, {date}, {taken} or {ext}.");
  const date = String(options.date).trim() || today;
  return sources.map((source, i) => {
    const dot = source.name.lastIndexOf(".");
    let [name, extension] = dot > 0 ? [source.name.slice(0, dot), source.name.slice(dot + 1)] : [source.name, ""];
    if (source.name.length > 255) throw invalid("A name is over 255 characters.", "Shorten it first.");
    if (replace) name = replace(name);
    const number = String(Number(options.start) + i * Number(options.step)).padStart(Number(options.digits), "0");
    const tags: Record<string, string> = { name, n: number, date, taken: source.taken ?? date, ext: extension };
    let made = pattern.replace(/\{(\w+)\}/g, (_, tag: string) => tags[tag]);
    made = CASES[String(options.case)](made);
    if (options.case === "lower" || options.case === "kebab" || options.case === "snake") extension = extension.toLowerCase();
    // A pattern that names the extension has already placed it.
    if (extension && !pattern.includes("{ext}")) made += `.${extension}`;
    return unique(
      safeName(made)
        .replace(/[. ]+$/, "")
        .slice(0, 200) || "file",
    );
  });
}
