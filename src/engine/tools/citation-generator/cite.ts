import { ToolError } from "../../core/contract";

export interface Source {
  web: boolean;
  authors: string;
  title: string;
  source: string;
  date: string;
  url: string;
}

const MONTHS = "January February March April May June July August September October November December".split(" ");
const SHORT = "Jan. Feb. Mar. Apr. May June July Aug. Sept. Oct. Nov. Dec.".split(" ");

function readDate(text: string) {
  if (!text) return null;
  const match = /^(\d{4})(?:-(\d{1,2})(?:-(\d{1,2}))?)?$/.exec(text);
  const [year, month, day] = (match ?? []).slice(1).map((part) => Number(part || 0));
  if (!match || month > 12 || day > 31) throw new ToolError("invalid_input", `${text} is not a date.`, { fix: "Write 2024, or 2024-03-15." });
  return { year, month, day };
}

/** "Jane Q. Doe" as its last name and the rest. A name already written "Doe, Jane" is kept. */
function splitName(name: string) {
  if (name.includes(",")) {
    const [last, first] = name.split(",", 2).map((part) => part.trim());
    return { last, first };
  }
  const words = name.split(/\s+/);
  return { last: words.at(-1)!, first: words.slice(0, -1).join(" ") };
}

const initials = (first: string) =>
  first
    .split(/[\s.]+/)
    .filter(Boolean)
    .map((word) => word.split("-").map((part) => `${part[0]}.`).join("-"))
    .join(" ");

/** Adds a full stop unless the text already ends a sentence. */
const stop = (text: string) => (!text || /[.?!]["”]?$/.test(text) ? text : `${text}.`);

export function cite(style: "apa" | "mla", { web, authors, title, source, date, url }: Source): string {
  const people = authors.split(";").map((name) => name.trim()).filter(Boolean).map(splitName);
  const when = readDate(date);
  if (style === "apa") {
    const names = people.map(({ last, first }) => (first ? `${last}, ${initials(first)}` : last));
    const by = names.length > 1 ? `${names.slice(0, -1).join(", ")}, & ${names.at(-1)}` : (names[0] ?? "");
    const full = when && `${when.year}${web && when.month ? `, ${MONTHS[when.month - 1]}${when.day ? ` ${when.day}` : ""}` : ""}`;
    const dated = `(${full || "n.d."}).`;
    // A site that is also the author is named once.
    const site = source && source !== by ? stop(source) : "";
    // With no author, the title takes its place.
    const head = by ? [stop(by), dated, stop(title)] : [stop(title), dated];
    return [...head, site, url].filter(Boolean).join(" ");
  }
  const [a, b] = people;
  let by = "";
  if (a) by = a.first ? `${a.last}, ${a.first}` : a.last;
  if (people.length === 2) by = `${by}, and ${[b.first, b.last].filter(Boolean).join(" ")}`;
  if (people.length > 2) by = `${by}, et al`;
  const day = when && [when.month && when.day ? when.day : "", when.month ? SHORT[when.month - 1] : "", when.year].filter(Boolean).join(" ");
  const rest = [source, day, url.replace(/^https?:\/\//, "")].filter(Boolean).join(", ");
  return [stop(by), web ? `"${stop(title)}"` : stop(title), stop(rest)].filter(Boolean).join(" ");
}
