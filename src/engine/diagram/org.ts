/** An organisation chart: people and who each reports to, laid out as a tree from the top. */
import Papa from "papaparse";
import { xmlText } from "../core/xml-text";
import { openWorkbook } from "../core/xlsx-read";

export const MOST_PEOPLE = 1000;

export interface Person {
  id: string;
  name: string;
  title: string;
  /** Who they report to. Nobody, for the top. */
  boss?: string;
}
export interface Org {
  name: string;
  people: Person[];
}

export const newPerson = (part: Partial<Person> = {}): Person => ({ id: `p${Math.random().toString(36).slice(2, 9)}`, name: "", title: "", ...part });

/** Whether `person` reporting to `boss` would have someone reporting to themselves, through others. */
export function reportsLoop(people: Person[], person: string, boss: string): boolean {
  const byId = new Map(people.map((one) => [one.id, one]));
  for (let at: string | undefined = boss, seen = 0; at && seen <= people.length; at = byId.get(at)?.boss, seen++) if (at === person) return true;
  return false;
}

/** Checks data from outside, such as a saved file. Null when it is no chart. Loops and unknown bosses are cut. */
export function cleanOrg(value: unknown): Org | null {
  const from = value as Partial<Org> | null;
  if (!from || !Array.isArray(from.people)) return null;
  const words = (text: unknown) => (typeof text === "string" ? text.slice(0, 120) : "");
  const ids = new Set<string>();
  const people = from.people.slice(0, MOST_PEOPLE).map((person) => {
    const clean = newPerson({ name: words(person?.name), title: words(person?.title) });
    if (typeof person?.id === "string" && !ids.has(person.id)) clean.id = person.id;
    ids.add(clean.id);
    if (typeof person?.boss === "string") clean.boss = person.boss;
    return clean;
  });
  const byId = new Map(people.map((one) => [one.id, one]));
  for (const person of people) {
    if (person.boss && !byId.has(person.boss)) delete person.boss;
    else if (person.boss && reportsLoop(people, person.id, person.boss)) delete person.boss;
  }
  return { name: words(from.name) || "Organisation", people };
}

export const CARD_W = 168;
export const CARD_H = 56;
const GAP_X = 20;
const GAP_Y = 44;
/** How far a stacked report is set in under its boss. */
const INSET = 24;

export interface OrgBox {
  person: Person;
  x: number;
  y: number;
  reports: number;
}
export interface OrgLayout {
  boxes: OrgBox[];
  links: string[];
  width: number;
  height: number;
}

/**
 * Bosses sit over the middle of their teams. A team of several people who manage nobody is stacked
 * in a column, so that a large team does not make the chart very wide.
 */
export function layoutOrg(people: Person[]): OrgLayout {
  const under = new Map<string | undefined, Person[]>();
  for (const person of people) (under.get(person.boss) ?? under.set(person.boss, []).get(person.boss)!).push(person);
  const boxes: OrgBox[] = [];
  const links: string[] = [];
  let height = 0;
  /** Draws a person's tree with its left edge at `left`, and says how wide it is and where its top card is. */
  const draw = (person: Person, left: number, y: number): { width: number; middle: number } => {
    const reports = under.get(person.id) ?? [];
    const box: OrgBox = { person, x: left, y, reports: reports.length };
    boxes.push(box);
    height = Math.max(height, y + CARD_H);
    if (!reports.length) return { width: CARD_W, middle: left + CARD_W / 2 };
    const below = y + CARD_H + GAP_Y;
    if (reports.length > 2 && reports.every((one) => !under.has(one.id))) {
      const spine = left + INSET / 2;
      reports.forEach((one, i) => {
        const top = y + CARD_H + 16 + i * (CARD_H + 12);
        boxes.push({ person: one, x: left + INSET, y: top, reports: 0 });
        links.push(`M${spine} ${y + CARD_H}V${top + CARD_H / 2}H${left + INSET}`);
        height = Math.max(height, top + CARD_H);
      });
      return { width: CARD_W + INSET, middle: left + CARD_W / 2 };
    }
    let at = left;
    const middles = reports.map((one) => {
      const sub = draw(one, at, below);
      at += sub.width + GAP_X;
      return sub.middle;
    });
    const width = Math.max(CARD_W, at - GAP_X - left);
    const middle = (middles[0] + middles.at(-1)!) / 2;
    box.x = Math.max(left, middle - CARD_W / 2);
    const rail = y + CARD_H + GAP_Y / 2;
    for (const to of middles) links.push(`M${box.x + CARD_W / 2} ${y + CARD_H}V${rail}H${to}V${below}`);
    return { width, middle: box.x + CARD_W / 2 };
  };
  let left = 0;
  for (const top of under.get(undefined) ?? []) left += draw(top, left, 0).width + GAP_X * 2;
  return { boxes, links, width: Math.max(CARD_W, ...boxes.map((box) => box.x + CARD_W)), height: Math.max(CARD_H, height) };
}

const short = (text: string, most: number) => (text.length > most ? `${text.slice(0, most - 1)}…` : text);
export const cardText = (person: Person) => ({ name: short(person.name || "Open role", 22), title: short(person.title, 26) });

/** The chart as a standalone picture, on white paper. */
export function orgSvg(org: Org): string {
  const { boxes, links, width, height } = layoutOrg(org.people);
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width + 48}" height="${height + 48}" viewBox="-24 -24 ${width + 48} ${height + 48}" font-family="system-ui, sans-serif" text-anchor="middle">`,
    `<rect x="-24" y="-24" width="100%" height="100%" fill="#fff"/>`,
    ...links.map((path) => `<path d="${path}" fill="none" stroke="#8a979d"/>`),
    ...boxes.map((box) => {
      const { name, title } = cardText(box.person);
      return `<g transform="translate(${box.x} ${box.y})"><rect width="${CARD_W}" height="${CARD_H}" rx="6" fill="#fff" stroke="#33434d"${box.person.name ? "" : ' stroke-dasharray="5 4"'}/><text x="${CARD_W / 2}" y="24" font-size="13" font-weight="600" fill="#14212a">${xmlText(name)}</text><text x="${CARD_W / 2}" y="42" font-size="11" fill="#5b6b73">${xmlText(title)}</text></g>`;
    }),
    "</svg>",
  ].join("");
}

const harmless = (cell: string) => (/^[=+\-@\t\r]/.test(cell) ? `'${cell}` : cell);

export function orgCsv(org: Org): string {
  const byId = new Map(org.people.map((one) => [one.id, one]));
  return `${Papa.unparse({ fields: ["Name", "Title", "Manager"], data: org.people.map((one) => [harmless(one.name), harmless(one.title), harmless(byId.get(one.boss ?? "")?.name ?? "")]) })}\r\n`;
}

/** A table with a column of names, and where it has them a title and a manager, named as in the list. */
function fromRows(rows: string[][], name: string): Org | null {
  const heads = (rows[0] ?? []).map((head) => String(head).trim().toLowerCase());
  const column = (...names: string[]) => heads.findIndex((head) => names.includes(head));
  const who = column("name", "employee", "employee name", "full name", "person");
  if (who < 0 || rows.length < 2) return null;
  const [title, boss] = [column("title", "role", "job title", "position"), column("manager", "reports to", "supervisor", "boss", "manager name")];
  const body = rows.slice(1, MOST_PEOPLE + 1).filter((row) => row.some((cell) => String(cell ?? "").trim()));
  const cell = (row: string[], at: number) => (at < 0 ? "" : String(row[at] ?? "").trim());
  const ids = new Map(body.map((row, i) => [cell(row, who).toLowerCase(), `p${i + 1}`]));
  return cleanOrg({ name, people: body.map((row, i) => ({ id: `p${i + 1}`, name: cell(row, who), title: cell(row, title), boss: ids.get(cell(row, boss).toLowerCase()) })) });
}

/** JSON as saved here, a CSV table, or the first sheet of an Excel file. */
export function readOrg(bytes: Uint8Array, file: string): Org | null {
  const name = file.replace(/\.[^.]+$/, "") || "Organisation";
  try {
    if (/\.(xlsx|xlsm)$/i.test(file)) return fromRows(openWorkbook(bytes, file).sheet(0).rows.map((row) => Array.from(row, (value) => String(value ?? ""))), name);
    const text = new TextDecoder().decode(bytes).replace(/^\uFEFF/, "").trim();
    if (text.startsWith("{")) return cleanOrg(JSON.parse(text));
    return fromRows(Papa.parse<string[]>(text, { skipEmptyLines: true }).data, name);
  } catch {
    return null;
  }
}
