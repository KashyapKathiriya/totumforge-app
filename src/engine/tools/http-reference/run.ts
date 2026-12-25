import { ToolError, type RecordRow, type RunTool } from "../../core/contract";
import { count } from "../../core/text";
import { HEADERS, METHODS, MIME, STATUS } from "./data";

type Kind = "status" | "method" | "header" | "mime";
interface Entry {
  kind: Kind;
  name: string;
  meaning: string;
  /** Exact words that find this entry first. */
  keys: string[];
}

const lines = (text: string) => text.split("\n").map((line) => line.split("|") as [string, string]);
const GROUPS = ["Informational", "Success", "Redirect", "Client error", "Server error"];

const entries: Entry[] = [
  ...lines(STATUS).map(([name, meaning]): Entry => ({
    kind: "status",
    name,
    meaning,
    keys: [name.slice(0, 3), `${name[0]}xx`, name.slice(4).toLowerCase()],
  })),
  ...lines(METHODS).map(([name, meaning]): Entry => ({ kind: "method", name, meaning, keys: [name.toLowerCase()] })),
  ...lines(HEADERS).map(([name, meaning]): Entry => ({ kind: "header", name, meaning, keys: [name.toLowerCase()] })),
  ...lines(MIME).map(([name, extensions]): Entry => {
    const list = extensions.split(" ").filter(Boolean);
    return {
      kind: "mime",
      name,
      meaning: list.length ? `Files: ${list.map((e) => `.${e}`).join(", ")}` : "Used for message bodies, not files",
      keys: [name, ...list, ...list.map((e) => `.${e}`)],
    };
  }),
];

const LABELS: Record<Kind, string> = { status: "Status", method: "Method", header: "Header", mime: "MIME type" };
const SHOWN = 60;

export const run: RunTool = (inputs, options) => {
  const query = String(inputs.search ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/:$/, "");
  const fix = "Try a code such as 404, a header such as cache-control, or an extension such as .svg.";
  if (!query) throw new ToolError("invalid_input", "There is nothing to search for.", { fix });
  if (query.length > 200) throw new ToolError("too_large", "This search is too long.", { fix: "Use a few words." });
  const words = query.split(" ");

  // Lower is better: exact name or code, then a match in the name, then in the meaning.
  const rank = (entry: Entry) => {
    if (entry.keys.includes(query)) return 0;
    const name = entry.name.toLowerCase();
    if (/^\d+$/.test(query)) return name.startsWith(query) && entry.kind === "status" ? 1 : -1;
    if (query.startsWith(".")) return -1;
    if (name.includes(query)) return 1;
    const all = `${name} ${entry.meaning.toLowerCase()}`;
    return words.every((word) => all.includes(word)) ? 2 : -1;
  };

  const found = entries
    .filter((entry) => options.kind === "all" || options.kind === entry.kind)
    .map((entry) => ({ entry, score: rank(entry) }))
    .filter((match) => match.score >= 0)
    .sort((a, b) => a.score - b.score);
  if (!found.length) throw new ToolError("invalid_input", `Nothing matches “${query.slice(0, 40)}”.`, { fix });

  const rows: RecordRow[] = found.slice(0, SHOWN).map(({ entry }) => ({
    label: entry.name,
    value: entry.meaning,
    note: entry.kind === "status" ? GROUPS[Number(entry.name[0]) - 1] : LABELS[entry.kind],
    tone: entry.kind !== "status" ? undefined : entry.name[0] === "2" ? "good" : entry.name[0] >= "4" ? "bad" : undefined,
  }));
  const facts = [count(found.length, "match", "matches")];
  if (found.length > SHOWN) facts.push(`First ${SHOWN} shown`);
  return { kind: "record", rows, facts };
};
